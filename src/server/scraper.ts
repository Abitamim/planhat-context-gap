import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import type { Vertical } from '../shared/types.js';

export type PageKind = 'home' | 'pricing' | 'careers' | 'product' | 'customers';

export interface ScrapedPage {
  url: string;
  kind: PageKind;
  text: string;
}

export interface ToolMention {
  name: string;
  /** True when the tool appears on a careers/ATS page, a much better sign of internal use. */
  inHiringContent: boolean;
  pageKind: PageKind;
  url: string;
  /** Short verbatim excerpt from the fetched page around the tool mention. */
  snippet: string;
}

export interface ScrapedSignals {
  tools: ToolMention[];
  pricingCues: string[];
  hiringCues: string[];
  vertical: Vertical;
}

export interface ScrapedCompanyData {
  domain: string;
  origin: string;
  title: string;
  description: string;
  text: string;
  pages: ScrapedPage[];
  fetchedPages: string[];
  signals: ScrapedSignals;
}

/** Thrown for input the server refuses to fetch (bad URL or SSRF risk). */
export class UnsafeUrlError extends Error {
  override name = 'UnsafeUrlError';
}

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// Raw download ceiling; modern sites can inline over 1MB of CSS/JS before <body>.
const RAW_MAX_BYTES = 2_500_000;
/** Markup kept per discovered page once scripts, styles and SVGs are removed. */
const PAGE_MAX_CHARS = 120_000;
const MAX_REDIRECTS = 4;

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4');
}
// IPv6: only global unicast is allowed (see isPublicAddress); these are carve-outs inside it.
blocked.addSubnet('2001::', 23, 'ipv6');
blocked.addSubnet('2001:db8::', 32, 'ipv6');
blocked.addSubnet('2002::', 16, 'ipv6');

const globalUnicast = new BlockList();
globalUnicast.addSubnet('2000::', 3, 'ipv6');

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family === 6) return globalUnicast.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
  return false;
}

function assertSafeHostname(hostname: string): void {
  if (hostname.startsWith('[') || isIP(hostname)) {
    throw new UnsafeUrlError('IP addresses are not allowed; enter a company domain.');
  }
  if (/(^|\.)(localhost|local|internal|localdomain|lan|home|arpa|test|invalid)$/i.test(hostname)) {
    throw new UnsafeUrlError('Internal or reserved hostnames are not allowed.');
  }
  const valid =
    hostname.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i.test(hostname);
  if (!valid) throw new UnsafeUrlError('That does not look like a valid public domain.');
}

export function normalizeDomain(input: string): { domain: string; origin: string } {
  const raw = input.trim();
  if (!raw) throw new UnsafeUrlError('A company URL or domain is required.');
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new UnsafeUrlError('That is not a valid URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnsafeUrlError('Only http(s) URLs are supported.');
  }
  if (url.username || url.password || url.port) {
    throw new UnsafeUrlError('URLs with credentials or custom ports are not allowed.');
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  assertSafeHostname(hostname);
  const domain = hostname.replace(/^www\./, '');
  assertSafeHostname(domain);
  return { domain, origin: `https://${domain}` };
}

/** Rejects hostnames that resolve to any non-public address. */
async function assertPublicDns(hostname: string, signal: AbortSignal): Promise<void> {
  const aborted = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('DNS lookup timed out')), { once: true });
  });
  const addresses = await Promise.race([lookup(hostname, { all: true }), aborted]);
  if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
    throw new UnsafeUrlError('That domain resolves to a private or reserved address.');
  }
}

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let out = '';
  let size = 0;
  try {
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      out += decoder.decode(value, { stream: true });
    }
  } catch {
    // Timeout mid-body: keep what arrived.
  } finally {
    reader.cancel().catch(() => {});
  }
  return out;
}

/** GET with manual redirects so every hop passes the SSRF checks. */
async function safeFetch(
  target: string,
  timeoutMs: number,
): Promise<{ url: string; html: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let url = new URL(target);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.port) {
        throw new UnsafeUrlError('Redirected to a disallowed URL.');
      }
      assertSafeHostname(url.hostname.replace(/\.$/, ''));
      await assertPublicDns(url.hostname, controller.signal);
      const res = await fetch(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel();
        url = new URL(location, url);
        continue;
      }
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || (type && !/text|html|xml/i.test(type))) {
        await res.body?.cancel();
        return null;
      }
      const html = await readCapped(res, RAW_MAX_BYTES);
      return { url: url.toString(), html };
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(s: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘' };
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] !== '#') return named[body.toLowerCase()] ?? match;
    const code = body[1]?.toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  });
}

function stripBlocks(html: string): string {
  // Unterminated blocks happen when the body is truncated, so also match end of input.
  return html
    .replace(/<!--[\s\S]*?(-->|$)/g, ' ')
    .replace(/<(script|style|svg|noscript)\b[\s\S]*?(<\/\1\s*>|$)/gi, ' ');
}

function toPlainText(html: string): string {
  return decodeEntities(stripBlocks(html).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMeta(html: string): { title: string; description: string } {
  const title = /<title[^>]*>([^<]{0,300})/i.exec(html)?.[1] ?? '';
  let description = '';
  for (const tag of html.match(/<meta\b[^>]{0,2000}>/gi) ?? []) {
    if (!/\b(name|property)\s*=\s*["'](description|og:description)["']/i.test(tag)) continue;
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    description = content?.[1] ?? content?.[2] ?? '';
    if (description) break;
  }
  const clean = (s: string) => decodeEntities(s).replace(/\s+/g, ' ').trim().slice(0, 500);
  return { title: clean(title), description: clean(description) };
}

const ATS_HOSTS = ['greenhouse.io', 'lever.co', 'ashbyhq.com'];

function discoverLinks(html: string, baseUrl: string, domain: string): { url: string; kind: PageKind }[] {
  const found: { url: string; kind: PageKind; rank: number }[] = [];
  for (const match of html.matchAll(/href\s*=\s*["']([^"'#]{1,500})/gi)) {
    let url: URL;
    try {
      url = new URL(decodeEntities(match[1]!), baseUrl);
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
    const host = url.hostname.toLowerCase();
    const isAts = ATS_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    const isInternal = host === domain || host.endsWith(`.${domain}`);
    if (!isAts && !isInternal) continue;
    if (/\.(png|jpe?g|svg|gif|webp|css|js|pdf|ico|xml|woff2?)$/i.test(url.pathname)) continue;

    let kind: PageKind;
    let rank: number;
    if (isAts) [kind, rank] = ['careers', 0];
    else if (/\/pricing\b|\/plans\b/i.test(url.pathname)) [kind, rank] = ['pricing', 1];
    else if (/\/(careers|jobs)\b/i.test(url.pathname)) [kind, rank] = ['careers', 2];
    else if (/\/customers?\b|\/case-studies/i.test(url.pathname)) [kind, rank] = ['customers', 3];
    else if (/\/(products?|platform)\b/i.test(url.pathname)) [kind, rank] = ['product', 4];
    else continue;
    url.hash = '';
    found.push({ url: url.toString(), kind, rank });
  }
  // Shortest path first, one per kind for breadth: pricing, careers, then customers/product.
  found.sort((a, b) => a.rank - b.rank || a.url.length - b.url.length);
  const picked: { url: string; kind: PageKind }[] = [];
  for (const { url, kind } of found) {
    if (picked.length < 3 && !picked.some((p) => p.kind === kind)) picked.push({ url, kind });
  }
  return picked;
}

const TOOL_PATTERNS: [string, RegExp][] = [
  ['Salesforce', /\bsalesforce\b|\bSFDC\b/i],
  ['HubSpot', /\bhubspot\b/i],
  ['Gainsight', /\bgainsight\b/i],
  ['ChurnZero', /\bchurnzero\b/i],
  ['Totango', /\btotango\b/i],
  ['Vitally', /\bVitally\b/],
  ['Zendesk', /\bzendesk\b/i],
  ['Intercom', /\bIntercom\b/],
  ['Jira', /\bjira\b/i],
  ['Linear', /\bLinear\b(?=\s*(?:,|\)|\/|and Jira|or Jira|integration))/],
  ['Certinia', /\bcertinia\b/i],
  ['FinancialForce', /\bfinancialforce\b/i],
  ['NetSuite', /\bnetsuite\b/i],
  ['Stripe', /\bStripe\b/],
  ['Snowflake', /\bSnowflake\b/],
  ['Slack', /\bSlack\b/],
  ['Gong', /\bGong\b(?!\s+(?:show|bath))/],
  ['Looker', /\bLooker\b/],
  ['Tableau', /\bTableau\b/],
];

const PRICING_CUES: [string, RegExp][] = [
  ['usage-based', /usage[- ]based|pay[- ]as[- ]you[- ]go|pay for what you use|metered/i],
  ['consumption', /consumption[- ](?:based|pricing|model)/i],
  ['credits', /\b(?:usage|monthly|annual|AI|API|compute)\s+credits\b|credits?[- ]based/i],
  ['per-seat', /per[- ](?:seat|user)\b|\/\s?(?:user|seat)\b/i],
  ['hybrid', /hybrid pricing|platform fee (?:plus|\+)/i],
  ['enterprise custom', /custom pricing|contact (?:us|sales) for pricing|talk to sales|\benterprise\b[^.]{0,40}\bcustom\b/i],
  ['volume tiers', /volume (?:discounts?|pricing|tiers?)|tiered pricing/i],
];

const HIRING_CUES: [string, RegExp][] = [
  ['Customer Success', /customer success (?:manager|engineer|lead|director|associate|operations)|(?:head|VP|director) of customer success/i],
  ['Solutions Engineer', /solutions? (?:engineer|architect|consultant)/i],
  ['Implementation', /implementation (?:manager|consultant|engineer|specialist|lead)|onboarding (?:manager|specialist)/i],
  ['Professional Services', /professional services/i],
  ['RevOps', /\brevops\b|revenue operations/i],
  ['Salesforce Admin', /salesforce admin(?:istrator)?/i],
  ['CS Ops', /\bCS ?Ops\b|customer success operations/i],
];

const VERTICAL_PATTERNS: [Vertical, RegExp][] = [
  ['FinTech', /\b(fintech|payments?|banking|lending|treasury|payroll|invoic\w+|accounting|card issuing|financial (?:services|institutions))\b/gi],
  ['Cybersecurity', /\b(cyber\w*|security posture|threat\w*|vulnerabilit\w+|zero trust|SIEM|SOC 2 automation|phishing|malware|identity security)\b/gi],
  ['DevTools', /\b(developers?|DevOps|DevSecOps|SDKs?|CI\/CD|observability|open[- ]source|deployments?|repositor\w+|kubernetes|API platform)\b/gi],
  ['Supply Chain / Ops', /\b(supply chain|logistics|warehous\w+|freight|shipping|inventory|procurement|manufactur\w+|fleet|field service)\b/gi],
  ['IT & Governance', /\b(IT (?:teams|management|service)|governance|ITSM|compliance|audit\w*|risk management|device management|asset management)\b/gi],
];

function classifyVertical(headline: string, body: string): Vertical {
  let best: Vertical = 'B2B SaaS';
  let bestScore = 3; // require real evidence before leaving the generic bucket
  for (const [vertical, pattern] of VERTICAL_PATTERNS) {
    // The title and description say what the company is; body hits are weaker.
    const score = (headline.match(pattern)?.length ?? 0) * 4 + Math.min(body.match(pattern)?.length ?? 0, 12);
    if (score > bestScore) [best, bestScore] = [vertical, score];
  }
  return best;
}

function extractSnippet(text: string, pattern: RegExp): string {
  const match = pattern.exec(text);
  if (!match || match.index === undefined) return '';
  const start = Math.max(0, match.index - 45);
  const end = Math.min(text.length, match.index + match[0].length + 65);
  let slice = text.slice(start, end).trim();
  if (start > 0) slice = slice.replace(/^\S*\s+/, '');
  if (end < text.length) slice = slice.replace(/\s+\S*$/, '');
  return slice.replace(/\s+/g, ' ').slice(0, 120);
}

function extractSignals(title: string, description: string, pages: ScrapedPage[]): ScrapedSignals {
  const headline = `${title} ${description}`;
  const all = `${headline} ${pages.map((p) => p.text).join(' ')}`;
  const careers = pages.filter((p) => p.kind === 'careers');
  const tools: ToolMention[] = [];
  for (const [name, pattern] of TOOL_PATTERNS) {
    const hiring = careers.find((p) => pattern.test(p.text));
    const page = hiring ?? pages.find((p) => pattern.test(p.text));
    if (page) {
      tools.push({
        name,
        inHiringContent: Boolean(hiring),
        pageKind: page.kind,
        url: page.url,
        snippet: extractSnippet(page.text, pattern),
      });
    }
  }
  return {
    tools,
    pricingCues: PRICING_CUES.filter(([, p]) => p.test(all)).map(([n]) => n),
    hiringCues: HIRING_CUES.filter(([, p]) => p.test(all)).map(([n]) => n),
    vertical: classifyVertical(headline, all),
  };
}

export async function scrapeCompany(inputUrl: string): Promise<ScrapedCompanyData> {
  const { domain, origin } = normalizeDomain(inputUrl);
  const pages: ScrapedPage[] = [];
  let title = '';
  let description = '';
  let homeHtml = '';
  let homeUrl = origin;

  // Apex first, then www for domains that only serve there. Private-address errors propagate.
  for (const candidate of [origin, `https://www.${domain}`]) {
    try {
      const res = await safeFetch(candidate, 5000);
      if (!res) continue;
      homeHtml = res.html;
      homeUrl = res.url;
      ({ title, description } = extractMeta(homeHtml));
      pages.push({ url: res.url, kind: 'home', text: toPlainText(homeHtml).slice(0, 30_000) });
      break;
    } catch (error) {
      if (error instanceof UnsafeUrlError) throw error;
    }
  }

  const finalDomain = new URL(homeUrl).hostname.replace(/^www\./, '');
  const links = homeHtml ? discoverLinks(homeHtml, homeUrl, finalDomain) : [];
  const results = await Promise.allSettled(
    links.map(async ({ url, kind }): Promise<ScrapedPage | null> => {
      const res = await safeFetch(url, 4000);
      return res ? { url: res.url, kind, text: toPlainText(stripBlocks(res.html).slice(0, PAGE_MAX_CHARS)).slice(0, 20_000) } : null;
    }),
  );
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) pages.push(result.value);
  }

  return {
    domain,
    origin,
    title,
    description,
    text: pages.map((p) => p.text).join('\n\n'),
    pages,
    fetchedPages: pages.map((p) => p.url),
    signals: extractSignals(title, description, pages),
  };
}
