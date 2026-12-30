import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, List, Printer } from 'lucide-react';
import type { AccountBrief, AnalyzeRequest, AnalyzeResponse } from '../../src/shared/types';
import HeaderBar, { type HealthState } from './components/HeaderBar';
import TerritorySidebar from './components/TerritorySidebar';
import OverviewTab from './components/OverviewTab';
import StakeholdersTab from './components/StakeholdersTab';
import OutboundTab from './components/OutboundTab';
import RoiRolloutTab from './components/RoiRolloutTab';
import { CopyButton, scoreTone } from './components/ui';
import { defaultRoiInputs, fullBriefMarkdown, sourceLabel, type RoiInputs } from './utils/exportBrief';

const TABS = ['Overview & Context Gap', 'Multi-Stakeholder Map', 'POV Outbound Studio', 'ROI & 30/60/90 Rollout'];

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body && typeof body === 'object' && 'error' in body ? String(body.error) : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return body as T;
}

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

export default function App() {
  const [accounts, setAccounts] = useState<AccountBrief[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState>('checking');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [roi, setRoi] = useState<RoiInputs | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setRoi(null);
    setSidebarOpen(false);
  }, []);

  useEffect(() => {
    request<Record<string, unknown>>('/api/health')
      .then((h) => setHealth([h.aiEnabled, h.aiAvailable, h.hasAi, h.ai].some((v) => v === true) ? 'ai' : 'heuristic'))
      .catch(() => setHealth('offline'));
    request<AccountBrief[] | { accounts: AccountBrief[] }>('/api/accounts')
      .then((data) => {
        const list = Array.isArray(data) ? data : data.accounts;
        setAccounts(list);
        const top = [...list].sort((a, b) => b.contextGapScore - a.contextGapScore)[0];
        setSelectedId((current) => current ?? top?.id ?? null);
      })
      .catch((e) => setLoadError(message(e)))
      .finally(() => setLoading(false));
  }, []);

  const analyze = async (url: string, focusNote?: string) => {
    setRunning(true);
    setError(null);
    try {
      const body: AnalyzeRequest = { url, focusNote };
      const { account } = await request<AnalyzeResponse>('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setAccounts((list) => [account, ...list.filter((a) => a.id !== account.id)]);
      select(account.id);
      setTab(0);
    } catch (e) {
      setError(`Teardown of ${url} failed: ${message(e)}`);
    } finally {
      setRunning(false);
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await request(`/api/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const rest = accounts.filter((a) => a.id !== id);
      setAccounts((list) => list.filter((a) => a.id !== id));
      if (selectedId === id) select(rest[0]?.id ?? null);
    } catch (e) {
      setError(`Delete failed: ${message(e)}`);
    }
  };

  const account = accounts.find((a) => a.id === selectedId);
  const inputs = account ? (roi ?? defaultRoiInputs(account.roiDefaults)) : null;
  // Inactive tabs stay mounted so edits survive and print gets the whole brief.
  const panel = (i: number) => (tab === i ? '' : 'hidden print:block');

  return (
    <div className="flex min-h-screen flex-col lg:h-screen print:block print:h-auto print:min-h-0">
      <HeaderBar health={health} running={running} error={error} onAnalyze={analyze} />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row print:block">
        <button type="button" onClick={() => setSidebarOpen((o) => !o)} aria-expanded={sidebarOpen} className="flex items-center gap-2 border-b border-line bg-white px-4 py-2 text-sm font-medium lg:hidden print:hidden">
          <List size={15} /> Territory Radar ({accounts.length})
        </button>
        <aside className={`${sidebarOpen ? 'block h-[70vh]' : 'hidden'} shrink-0 border-b border-line lg:block lg:h-auto lg:w-[330px] lg:border-r lg:border-b-0 print:hidden`}>
          <TerritorySidebar accounts={accounts} selectedId={selectedId} onSelect={select} onDelete={remove} />
        </aside>
        <main className="min-w-0 flex-1 p-4 lg:overflow-y-auto lg:p-6 print:overflow-visible print:p-0">
          {!account || !inputs ? (
            <div className="card p-8 text-center text-sm text-muted">
              {loading ? 'Loading territory…' : loadError ? `Could not load accounts: ${loadError}` : 'No account selected. Run a teardown or pick one from the radar.'}
            </div>
          ) : (
            <div key={account.id} className="mx-auto max-w-6xl space-y-4">
              <section className="card flex flex-wrap items-start gap-5 p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h1 className="text-2xl font-bold tracking-tight">{account.name}</h1>
                    <a href={`https://${account.domain.replace(/^https?:\/\//, '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
                      {account.domain} <ExternalLink size={12} />
                    </a>
                  </div>
                  <p className="mt-1 text-sm text-muted">{account.oneLiner}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                    <span className="rounded-full border border-line px-2 py-0.5">{account.hq}</span>
                    <span className="rounded-full border border-line px-2 py-0.5">{account.stage}</span>
                    <span className="rounded-full border border-line px-2 py-0.5 tabular-nums">~{account.employeesApprox.toLocaleString()} employees</span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-positive">{account.pricingModel}</span>
                    <span className={`rounded-full px-2 py-0.5 ${account.priority.startsWith('Tier 1') ? 'bg-indigo-50 text-accent' : account.priority.startsWith('Tier 2') ? 'bg-amber-50 text-mid' : 'bg-slate-100 text-muted'}`}>{account.priority}</span>
                    <span className="rounded-full bg-ink px-2 py-0.5 text-white">{sourceLabel(account)}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-3">
                  <div className={`rounded-xl px-4 py-2 text-center ring-1 ${scoreTone(account.contextGapScore)}`}>
                    <div className="font-mono text-4xl font-semibold tabular-nums">{account.contextGapScore}</div>
                    <div className="eyebrow !text-current">Context Gap Score</div>
                  </div>
                  <div className="flex gap-2 print:hidden">
                    <CopyButton primary label="Copy Full Brief (MD)" text={fullBriefMarkdown(account, inputs)} />
                    <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink">
                      <Printer size={13} /> Print / PDF
                    </button>
                  </div>
                </div>
              </section>
              <nav className="flex gap-1 overflow-x-auto border-b border-line print:hidden">
                {TABS.map((t, i) => (
                  <button key={t} type="button" onClick={() => setTab(i)} aria-current={tab === i} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${tab === i ? 'border-accent text-ink' : 'border-transparent text-slate-500 hover:text-ink'}`}>
                    {t}
                  </button>
                ))}
              </nav>
              <div className={panel(0)}><OverviewTab account={account} /></div>
              <div className={panel(1)}><StakeholdersTab account={account} /></div>
              {/* Outbound drafts are internal and left off the printed handout. */}
              <div className={tab === 2 ? 'print:hidden' : 'hidden'}><OutboundTab account={account} /></div>
              <div className={panel(3)}><RoiRolloutTab account={account} inputs={inputs} onChange={setRoi} /></div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
