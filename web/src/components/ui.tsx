import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../utils/exportBrief';

export function CopyButton({ text, label = 'Copy', primary = false }: { text: string; label?: string; primary?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label || 'Copy'}
      onClick={async () => {
        if (!(await copyText(text))) return;
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition print:hidden ${
        primary ? 'border-accent bg-accent text-white hover:bg-indigo-700' : 'border-line bg-white text-muted hover:border-slate-300 hover:text-ink'
      }`}
    >
      {done ? <Check size={13} /> : <Copy size={13} />}
      {done ? 'Copied!' : label}
    </button>
  );
}

export function scoreTone(score: number): string {
  if (score >= 80) return 'bg-indigo-50 text-accent ring-indigo-200';
  if (score >= 65) return 'bg-amber-50 text-mid ring-amber-200';
  return 'bg-slate-100 text-muted ring-slate-200';
}

export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
        active ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted hover:border-slate-300'
      }`}
    >
      {children}
    </button>
  );
}
