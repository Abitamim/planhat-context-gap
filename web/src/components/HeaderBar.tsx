import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

export type HealthState = 'checking' | 'ai' | 'heuristic' | 'offline';

const STEPS = ['Fetching site & careers', 'Extracting stack & pricing signals', 'Synthesizing Planhat Deal Brief'];
const CHIPS = ['ramp.com', 'snyk.io', 'linear.app'];

const HEALTH: Record<HealthState, [string, string]> = {
  checking: ['bg-slate-300', 'Checking…'],
  ai: ['bg-positive', 'Live AI'],
  heuristic: ['bg-mid', 'Signal mode'],
  offline: ['bg-red-500', 'API offline'],
};

interface Props {
  health: HealthState;
  running: boolean;
  error: string | null;
  onAnalyze: (url: string, focusNote?: string) => void;
}

export default function HeaderBar({ health, running, error, onAnalyze }: Props) {
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!running) return;
    setStep(0);
    const timers = [setTimeout(() => setStep(1), 2500), setTimeout(() => setStep(2), 6500)];
    return () => timers.forEach(clearTimeout);
  }, [running]);

  const run = (target: string) => {
    if (running || !target.trim()) return;
    setUrl(target);
    onAnalyze(target.trim(), note.trim() || undefined);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(url);
  };
  const [dot, label] = HEALTH[health];
  const input = 'rounded-lg border border-line bg-white px-3 py-1.5 text-sm placeholder:text-slate-400';

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-white/95 backdrop-blur print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="grid size-8 place-items-center rounded-lg bg-ink">
            <div className="size-3.5 rounded-full border-2 border-white border-r-accent" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm">
              <span className="font-bold tracking-tight">ContextGap</span>
              <span className="rounded border border-line px-1.5 py-px text-[10px] font-medium text-muted">Atlanta Hub</span>
              <span className="flex items-center gap-1.5 text-[11px] text-muted">
                <span className={`size-1.5 rounded-full ${dot}`} />
                {label}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">Planhat OS Mid-Market AE Workbench</div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <form onSubmit={submit} className="flex flex-wrap items-center justify-end gap-2">
            <span className="eyebrow hidden xl:inline">Analyze any company URL</span>
            <input className={`${input} w-44`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ramp.com" aria-label="Company domain" />
            <input className={`${input} w-56`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Focus note (optional)" aria-label="Focus note" />
            <button type="submit" disabled={running || !url.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {running ? <Loader2 size={14} className="animate-spin" /> : <ArrowRight size={14} />}
              Run Teardown
            </button>
          </form>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            Try live:
            {CHIPS.map((c) => (
              <button key={c} type="button" disabled={running} onClick={() => run(c)} className="rounded-md border border-line bg-page px-2 py-0.5 font-mono text-muted hover:border-accent hover:text-accent disabled:opacity-50">
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>
      {running && (
        <div role="status" className="border-t border-line bg-indigo-50/60 px-4 py-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            {STEPS.map((s, i) => (
              <span key={s} className={`flex items-center gap-1.5 ${i === step ? 'font-semibold text-accent' : i < step ? 'text-positive' : 'text-slate-400'}`}>
                <span className={`size-1.5 rounded-full bg-current ${i === step ? 'animate-pulse' : ''}`} />
                {s}
              </span>
            ))}
          </div>
          <div className="mt-1.5 h-0.5 overflow-hidden rounded bg-indigo-100">
            <div className="h-full bg-accent transition-all duration-1000" style={{ width: `${[25, 60, 90][step]}%` }} />
          </div>
        </div>
      )}
      {error && !running && (
        <div role="alert" className="border-t border-red-200 bg-red-50 px-4 py-1.5 text-xs text-red-700">
          {error}
        </div>
      )}
    </header>
  );
}
