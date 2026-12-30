import { ExternalLink, SearchCheck } from 'lucide-react';
import type { AccountBrief } from '../../../src/shared/types';

function shortUrl(raw: string): string {
  try {
    const u = new URL(raw);
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
    return `${u.hostname.replace(/^www\./, '')}${path}`.slice(0, 42);
  } catch {
    return raw.slice(0, 42);
  }
}

const CAPABILITIES = [
  ['Single Customer Context Layer', 'One record from first deal to renewal'],
  ['Multiplayer Pi Sessions', 'Teams and agents working the same account'],
  ['Mutable Artifacts', 'Plans and reviews that update with the data'],
  ['Governed Automations', 'Workflows with approvals and audit trail'],
];

export default function OverviewTab({ account }: { account: AccountBrief }) {
  const s = account.scoreBreakdown;
  const pillars: [string, number][] = [
    ['Stack Fragmentation', s.stackFragmentation],
    ['Outcome & Usage Fit', s.outcomePricingFit],
    ['Handoff Complexity', s.handoffComplexity],
    ['Timing & Trigger', s.timingTrigger],
  ];
  return (
    <div className="space-y-4">
      <section className="card grid gap-x-8 gap-y-3 p-4 md:grid-cols-2 print:grid-cols-2">
        {pillars.map(([label, value]) => (
          <div key={label}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-muted">{label}</span>
              <span className="font-mono tabular-nums">{value}/25</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, value * 4)}%` }} />
            </div>
          </div>
        ))}
      </section>

      <section className="card border-l-4 !border-l-accent p-5">
        <div className="eyebrow !text-accent">Why Planhat, Why Now</div>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed">{account.whyNowThesis}</p>
      </section>

      <section>
        <h2 className="eyebrow mb-2">Context Layer Transformation</h2>
        <div className="grid gap-3 xl:grid-cols-2 print:grid-cols-2">
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Today's Fragmented Stack</h3>
            <ul className="mt-3 space-y-2">
              {account.currentStack.map((t) => (
                <li key={`${t.layer}-${t.name}`} className="rounded-lg border border-dashed border-slate-300 p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{t.name}</span>
                    <span className="eyebrow">{t.layer}</span>
                    <span className={`ml-auto rounded px-1.5 py-px text-[10px] font-semibold ${t.status === 'confirmed' ? 'bg-emerald-50 text-positive' : 'bg-amber-50 text-mid'}`}>
                      {t.status === 'confirmed' ? 'Confirmed' : 'Likely'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{t.frictionNote}</p>
                  <div className="mt-2 flex flex-wrap items-start gap-1.5 rounded-md bg-page px-2 py-1.5 text-[11px] leading-snug text-slate-600">
                    <SearchCheck size={12} className="mt-0.5 shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-ink">How found: </span>
                      <span>{t.howFound}</span>
                      {t.sourceUrl && (
                        <a
                          href={t.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-1.5 inline-flex items-center gap-0.5 font-mono text-[10.5px] font-medium text-accent hover:underline"
                        >
                          {shortUrl(t.sourceUrl)}
                          <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">{account.brokenHandoffSummary}</p>
          </div>
          <div className="rounded-xl border-2 border-positive/40 bg-gradient-to-b from-emerald-50/60 to-indigo-50/60 p-4">
            <h3 className="text-sm font-semibold text-accent">Unified on Planhat OS + Pi</h3>
            <p className="mt-3 text-sm leading-relaxed">{account.unifiedPlanhatVision}</p>
            <ul className="mt-4 space-y-2">
              {CAPABILITIES.map(([name, desc]) => (
                <li key={name} className="card p-2.5">
                  <div className="text-sm font-semibold">{name}</div>
                  <div className="text-xs text-muted">{desc}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section>
        <h2 className="eyebrow mb-2">Detected Public Signals</h2>
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3 print:grid-cols-2">
          {account.signals.map((g) => (
            <article key={g.id} className="card p-3.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-accent">{g.category}</span>
                <span className="rounded-full border border-line px-2 py-0.5 text-muted">{g.source}</span>
                <span className={`ml-auto flex items-center gap-1 font-medium ${g.strength === 'high' ? 'text-positive' : 'text-mid'}`}>
                  <span className="size-1.5 rounded-full bg-current" />
                  {g.strength === 'high' ? 'High' : 'Medium'}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-semibold">{g.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">{g.detail}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
