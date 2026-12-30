import { Check, RotateCcw } from 'lucide-react';
import type { AccountBrief } from '../../../src/shared/types';
import { businessCaseMarkdown, computeRoi, defaultRoiInputs, money, type RoiInputs, type UpliftPct } from '../utils/exportBrief';
import { CopyButton, Pill } from './ui';

type NumericKey = Exclude<keyof RoiInputs, 'nrrUpliftPct'>;

const CONTROLS: [NumericKey, string, number, number, number][] = [
  ['estimatedArrM', 'Estimated ARR ($M)', 1, 500, 1],
  ['currentNrrPct', 'Current NRR (%)', 70, 150, 1],
  ['aeCount', 'AEs', 0, 150, 1],
  ['csmCount', 'CSMs', 0, 150, 1],
  ['psCount', 'PS / Implementation Reps', 0, 100, 1],
  ['currentStackAnnualK', 'Current Fragmented Stack ($K/yr)', 0, 1000, 5],
  ['manualHoursPerRepPerWeek', 'Manual Prep & Handoff Hrs/Rep/Wk', 0, 20, 0.5],
  ['avgFullyLoadedHourly', 'Avg Fully Loaded Cost ($/hr)', 30, 200, 5],
  ['investmentK', 'Est. Planhat OS Investment ($K/yr)', 10, 500, 5],
];

interface Props {
  account: AccountBrief;
  inputs: RoiInputs;
  onChange: (inputs: RoiInputs | null) => void;
}

export default function RoiRolloutTab({ account, inputs, onChange }: Props) {
  const r = computeRoi(inputs);
  const defaults = defaultRoiInputs(account.roiDefaults);
  const outputs: [string, string, string][] = [
    ['Stack Consolidation Savings', money(r.stackSavings), '45% of fragmented CS/PSA/BI point tools'],
    ['Reclaimed Team Capacity', money(r.capacityValue), `${r.fte.toFixed(1)} FTE · 40% less manual prep/handoffs`],
    ['Incremental NRR Retention Value', money(r.nrrValue), `+${inputs.nrrUpliftPct}% NRR on $${inputs.estimatedArrM}M ARR (from ${inputs.currentNrrPct}%)`],
  ];

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Business Case Calculator</h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink print:hidden">
              <RotateCcw size={13} /> Reset Defaults
            </button>
            <CopyButton primary label="Copy Executive Business Case" text={businessCaseMarkdown(account, inputs)} />
          </div>
        </div>
        <div className="grid gap-6 xl:grid-cols-[1fr_20rem] print:grid-cols-2">
          <div className="grid content-start gap-x-6 gap-y-3 md:grid-cols-2 print:grid-cols-1 print:gap-y-1">
            {CONTROLS.map(([key, label, min, max, step]) => (
              <div key={key}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-muted">{label}</span>
                  <input
                    type="number"
                    aria-label={label}
                    min={0}
                    step={step}
                    value={inputs[key]}
                    onChange={(e) => onChange({ ...inputs, [key]: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-20 rounded border border-line px-1.5 py-0.5 text-right font-mono tabular-nums"
                  />
                </div>
                <input
                  type="range"
                  aria-label={`${label} slider`}
                  min={min}
                  max={Math.max(max, Math.ceil(defaults[key] * 2))}
                  step={step}
                  value={inputs[key]}
                  onChange={(e) => onChange({ ...inputs, [key]: Number(e.target.value) })}
                  className="w-full print:hidden"
                />
                {key === 'investmentK' && <div className="text-[11px] text-mid italic">Editable placeholder — adjust per deal</div>}
              </div>
            ))}
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted">Expected NRR Uplift</div>
              <div className="flex gap-1.5">
                {([1, 1.5, 2.5] as UpliftPct[]).map((u) => (
                  <Pill key={u} active={inputs.nrrUpliftPct === u} onClick={() => onChange({ ...inputs, nrrUpliftPct: u })}>
                    +{u.toFixed(1)}%
                  </Pill>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-2">
            {outputs.map(([label, value, note]) => (
              <div key={label} className="rounded-lg border border-line p-3">
                <div className="eyebrow">{label}</div>
                <div className="font-mono text-xl font-semibold tabular-nums">{value}<span className="text-xs text-slate-400">/yr</span></div>
                <div className="text-[11px] text-slate-500">{note}</div>
              </div>
            ))}
            <div className="rounded-lg bg-ink p-4 text-white">
              <div className="eyebrow !text-slate-400">Total Year-1 Economic Impact</div>
              <div className="font-mono text-3xl font-semibold tabular-nums">{money(r.total)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-3">
                <div>
                  <div className="text-[11px] text-slate-400">ROI Multiple</div>
                  <div className="font-mono text-lg text-emerald-400 tabular-nums">{r.multiple.toFixed(1)}×</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Est. Payback</div>
                  <div className="font-mono text-lg tabular-nums">{r.total > 0 ? `${r.paybackMonths.toFixed(1)} mo` : '—'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="eyebrow mb-2">30 / 60 / 90-Day Planhat Deployment Blueprint</h2>
        <div className="grid gap-3 lg:grid-cols-3 print:grid-cols-3">
          {account.rolloutPlan.map((p) => (
            <article key={p.phase} className="card flex flex-col border-t-2 !border-t-accent p-4">
              <div className="font-mono text-[11px] font-semibold text-accent">{p.phase}</div>
              <h3 className="mt-1 text-sm font-semibold">{p.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">{p.objective}</p>
              <ul className="mt-3 flex-1 space-y-1.5">
                {p.deliverables.map((d) => (
                  <li key={d} className="flex gap-2 text-xs">
                    <Check size={13} className="mt-px shrink-0 text-positive" />
                    {d}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-1 border-t border-line pt-3">
                {p.planhatModules.map((m) => (
                  <span key={m} className="rounded bg-page px-1.5 py-0.5 text-[10.5px] font-medium text-muted">{m}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
