import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { AccountBrief } from '../../../src/shared/types';
import { Pill, scoreTone } from './ui';

const FILTERS = ['All', 'Atlanta Hub', 'Tier 1 Hot', 'Live'] as const;
type Filter = (typeof FILTERS)[number];
type Sort = 'score' | 'atlanta' | 'alpha';

interface Props {
  accounts: AccountBrief[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

const isHot = (a: AccountBrief) => a.priority.startsWith('Tier 1');

export default function TerritorySidebar({ accounts, selectedId, onSelect, onDelete }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [vertical, setVertical] = useState('all');
  const [sort, setSort] = useState<Sort>('score');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts
      .filter((a) => !q || `${a.name} ${a.domain} ${a.hq} ${a.vertical}`.toLowerCase().includes(q))
      .filter((a) => vertical === 'all' || a.vertical === vertical)
      .filter((a) =>
        filter === 'All' ? true : filter === 'Atlanta Hub' ? a.isAtlantaHub : filter === 'Tier 1 Hot' ? isHot(a) : a.sourceMode !== 'curated',
      )
      .sort((a, b) => {
        if (sort === 'alpha') return a.name.localeCompare(b.name);
        if (sort === 'atlanta' && a.isAtlantaHub !== b.isAtlantaHub) return a.isAtlantaHub ? -1 : 1;
        return b.contextGapScore - a.contextGapScore;
      });
  }, [accounts, query, filter, vertical, sort]);

  const stats: [string, number][] = [
    ['Territory Accounts', accounts.length],
    ['Atlanta Hub', accounts.filter((a) => a.isAtlantaHub).length],
    ['Tier 1 Hot', accounts.filter(isHot).length],
    ['Avg Gap Score', accounts.length ? Math.round(accounts.reduce((n, a) => n + a.contextGapScore, 0) / accounts.length) : 0],
  ];
  const verticals = [...new Set(accounts.map((a) => a.vertical))].sort();
  const select = 'w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-muted';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2.5 border-b border-line p-3">
        <div className="eyebrow">Territory Radar</div>
        <div className="grid grid-cols-2 gap-2">
          {stats.map(([label, value]) => (
            <div key={label} className="card px-2.5 py-2">
              <div className="font-mono text-lg font-semibold tabular-nums">{value}</div>
              <div className="text-[10.5px] text-slate-500">{label}</div>
            </div>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-line bg-white px-2.5 py-1.5">
          <Search size={13} className="text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search accounts" aria-label="Search accounts" className="w-full text-sm outline-none" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Pill key={f} active={filter === f} onClick={() => setFilter(f)}>
              {f}
            </Pill>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Vertical" className={select} value={vertical} onChange={(e) => setVertical(e.target.value)}>
            <option value="all">All verticals</option>
            {verticals.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select aria-label="Sort" className={select} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="score">Highest Score</option>
            <option value="atlanta">Atlanta First</option>
            <option value="alpha">Alphabetical</option>
          </select>
        </div>
      </div>
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
        {visible.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No accounts match.</li>}
        {visible.map((a) => {
          const live = a.sourceMode !== 'curated';
          const signal = a.signals.find((s) => s.strength === 'high') ?? a.signals[0];
          return (
            <li key={a.id} className="relative">
              <button
                type="button"
                onClick={() => onSelect(a.id)}
                aria-current={a.id === selectedId}
                className={`card flex w-full items-start gap-2 p-2.5 text-left transition hover:border-slate-300 ${a.id === selectedId ? '!border-accent ring-1 ring-accent' : ''}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{a.name}</span>
                    {a.isAtlantaHub && <span className="rounded bg-emerald-50 px-1 text-[9.5px] font-bold text-positive">ATL</span>}
                    {live && <span className="rounded bg-indigo-50 px-1 text-[9.5px] font-bold text-accent">LIVE</span>}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">
                    {a.vertical} · {a.hq}
                  </div>
                  {signal && <div className="mt-1 inline-block max-w-full truncate rounded bg-page px-1.5 py-0.5 text-[10.5px] text-muted">{signal.title}</div>}
                </div>
                <span className={`rounded-md px-1.5 py-1 font-mono text-sm font-semibold tabular-nums ring-1 ${scoreTone(a.contextGapScore)}`}>{a.contextGapScore}</span>
              </button>
              {live && (
                <button type="button" onClick={() => onDelete(a.id)} aria-label={`Delete ${a.name}`} className="absolute right-1 bottom-1 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                  <X size={12} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
