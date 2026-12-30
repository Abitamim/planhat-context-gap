import { useState } from 'react';
import type { AccountBrief, PersonaRole } from '../../../src/shared/types';
import { CopyButton, Pill } from './ui';

export default function StakeholdersTab({ account }: { account: AccountBrief }) {
  const [focus, setFocus] = useState<PersonaRole | 'All'>(account.personas[0]?.role ?? 'All');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 print:hidden">
        <Pill active={focus === 'All'} onClick={() => setFocus('All')}>
          View all
        </Pill>
        {account.personas.map((p) => (
          <Pill key={p.role} active={focus === p.role} onClick={() => setFocus(p.role)}>
            {p.role}
          </Pill>
        ))}
      </div>
      {account.personas.map((p) => (
        <article key={p.role} className={`card space-y-4 p-5 ${focus === 'All' || focus === p.role ? '' : 'hidden print:block'}`}>
          <header>
            <div className="eyebrow !text-accent">{p.role}</div>
            <h3 className="text-lg font-semibold tracking-tight">{p.likelyTitle}</h3>
          </header>
          <dl className="grid gap-4 md:grid-cols-3 print:grid-cols-3">
            {[
              ['Top Priority', p.topPriority],
              ['Pain Hypothesis', p.painHypothesis],
              ['Planhat OS Value Angle', p.planhatAngle],
            ].map(([k, v]) => (
              <div key={k} className="border-t border-line pt-2">
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3.5">
            <div className="eyebrow !text-accent">Pi Multiplayer Workflow Example</div>
            <p className="mt-1.5 text-sm leading-relaxed">{p.piWorkflowExample}</p>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="eyebrow">Discovery Questions</span>
              <CopyButton label="Copy all" text={p.discoveryQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')} />
            </div>
            <ol className="divide-y divide-line">
              {p.discoveryQuestions.map((q, i) => (
                <li key={q} className="flex items-start gap-3 py-2">
                  <span className="font-mono text-xs text-accent tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex-1 text-sm">{q}</span>
                  <CopyButton label="" text={q} />
                </li>
              ))}
            </ol>
          </div>
          <div className="grid overflow-hidden rounded-lg border border-line md:grid-cols-2 print:grid-cols-2">
            <div className="bg-amber-50/70 p-3.5">
              <div className="eyebrow !text-mid">Likely Objection</div>
              <p className="mt-1.5 text-sm italic">“{p.likelyObjection}”</p>
            </div>
            <div className="bg-emerald-50/70 p-3.5">
              <div className="eyebrow !text-positive">Talk Track</div>
              <p className="mt-1.5 text-sm">{p.objectionResponse}</p>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
