import { useState } from 'react';
import type { AccountBrief, PersonaRole } from '../../../src/shared/types';
import { CopyButton, Pill } from './ui';

const FIELDS = [
  ['email1', 'Email 1 (Signal-Led)', 11],
  ['followUp', 'Follow-Up Email', 8],
  ['linkedInDm', 'LinkedIn DM', 5],
  ['coldCallOpener', '30-Second Cold Call Opener', 6],
] as const;

const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export default function OutboundTab({ account }: { account: AccountBrief }) {
  const [persona, setPersona] = useState<PersonaRole | undefined>(account.outbound[0]?.persona);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const touch = account.outbound.find((o) => o.persona === persona);
  if (!touch) return <div className="card p-5 text-sm text-muted">No outbound drafts for this account.</div>;

  const value = (field: keyof typeof touch) => edits[`${touch.persona}:${field}`] ?? touch[field];
  const set = (field: string, v: string) => setEdits((e) => ({ ...e, [`${touch.persona}:${field}`]: v }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {account.outbound.map((o) => (
          <Pill key={o.persona} active={persona === o.persona} onClick={() => setPersona(o.persona)}>
            {o.persona}
          </Pill>
        ))}
      </div>
      {FIELDS.map(([field, title, rows]) => {
        const body = value(field);
        const isEmail = field === 'email1';
        const subject = value('subject');
        return (
          <section key={field} className="card p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{title}</h3>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">{words(body)} words</span>
                <CopyButton text={isEmail ? `Subject: ${subject}\n\n${body}` : body} />
              </div>
            </div>
            {isEmail && (
              <label className="mb-2 flex items-center gap-2 border-b border-line pb-2 text-sm">
                <span className="eyebrow">Subject</span>
                <input className="w-full font-medium outline-none" value={subject} onChange={(e) => set('subject', e.target.value)} />
              </label>
            )}
            <textarea
              aria-label={title}
              rows={rows}
              value={body}
              onChange={(e) => set(field, e.target.value)}
              className="field-sizing-content w-full resize-y rounded-lg bg-page p-3 text-sm leading-relaxed"
            />
          </section>
        );
      })}
    </div>
  );
}
