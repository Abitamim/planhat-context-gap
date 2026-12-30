import type { AccountBrief, RoiDefaults } from '../../../src/shared/types';

export type UpliftPct = 1 | 1.5 | 2.5;

export interface RoiInputs extends RoiDefaults {
  nrrUpliftPct: UpliftPct;
  investmentK: number;
}

export function defaultRoiInputs(d: RoiDefaults): RoiInputs {
  const people = d.aeCount + d.csmCount + d.psCount;
  return { ...d, nrrUpliftPct: 1.5, investmentK: Math.min(250, Math.max(40, Math.round(people + 30))) };
}

export function computeRoi(i: RoiInputs) {
  const stackSavings = i.currentStackAnnualK * 1000 * 0.45;
  const hoursSaved = (i.aeCount + i.csmCount + i.psCount) * i.manualHoursPerRepPerWeek * 0.4 * 48;
  const capacityValue = hoursSaved * i.avgFullyLoadedHourly;
  const fte = hoursSaved / (48 * 40);
  const nrrValue = i.estimatedArrM * 1_000_000 * (i.nrrUpliftPct / 100);
  const total = stackSavings + capacityValue + nrrValue;
  const investment = i.investmentK * 1000;
  return {
    stackSavings,
    capacityValue,
    fte,
    nrrValue,
    total,
    multiple: investment > 0 ? total / investment : 0,
    paybackMonths: total > 0 ? investment / (total / 12) : 0,
  };
}

export function money(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

export function sourceLabel(a: AccountBrief): string {
  if (a.sourceMode === 'curated') return 'Curated Territory';
  const label = a.sourceMode === 'live-ai' ? 'Live AI Teardown' : 'Live Signal Teardown';
  return a.fetchedPages ? `${label} · ${a.fetchedPages.length} pages` : label;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    el.remove();
    return ok;
  }
}

export function businessCaseMarkdown(a: AccountBrief, i: RoiInputs): string {
  const r = computeRoi(i);
  return [
    `## Executive Business Case: ${a.name}`,
    '',
    `**Assumptions:** ARR $${i.estimatedArrM}M · NRR ${i.currentNrrPct}% · ${i.aeCount} AEs / ${i.csmCount} CSMs / ${i.psCount} PS · fragmented stack $${i.currentStackAnnualK}K/yr · ${i.manualHoursPerRepPerWeek} manual hrs/rep/wk at $${i.avgFullyLoadedHourly}/hr`,
    '',
    '| Value driver | Annual |',
    '|---|---|',
    `| Stack consolidation savings (45%) | ${money(r.stackSavings)} |`,
    `| Reclaimed team capacity (${r.fte.toFixed(1)} FTE) | ${money(r.capacityValue)} |`,
    `| NRR retention value (+${i.nrrUpliftPct}%) | ${money(r.nrrValue)} |`,
    `| **Total Year-1 economic impact** | **${money(r.total)}** |`,
    '',
    `Planhat OS investment (placeholder): $${i.investmentK}K/yr · ROI ${r.multiple.toFixed(1)}x · payback ${r.paybackMonths.toFixed(1)} months`,
  ].join('\n');
}

export function fullBriefMarkdown(a: AccountBrief, i: RoiInputs): string {
  const s = a.scoreBreakdown;
  return [
    `# ${a.name}: Planhat Deal Brief`,
    `${a.domain} · ${a.hq} · ${a.stage} · ${a.vertical} · ${a.pricingModel}`,
    `**${a.priority}** · Context Gap Score **${a.contextGapScore}/100** · ${sourceLabel(a)}`,
    '',
    a.oneLiner,
    '',
    '## Why Planhat, why now',
    a.whyNowThesis,
    '',
    `Stack Fragmentation ${s.stackFragmentation}/25 · Outcome & Usage Fit ${s.outcomePricingFit}/25 · Handoff Complexity ${s.handoffComplexity}/25 · Timing & Trigger ${s.timingTrigger}/25`,
    '',
    "## Today's stack",
    ...a.currentStack.map(
      (t) =>
        `- **${t.name}** (${t.layer}, ${t.status}): ${t.frictionNote}\n  - _How found:_ ${t.howFound}${t.sourceUrl ? ` (${t.sourceUrl})` : ''}`,
    ),
    '',
    a.brokenHandoffSummary,
    '',
    '## Unified on Planhat OS + Pi',
    a.unifiedPlanhatVision,
    '',
    '## Public signals',
    ...a.signals.map((g) => `- [${g.category} · ${g.source} · ${g.strength}] **${g.title}**: ${g.detail}`),
    '',
    '## Stakeholders',
    ...a.personas.flatMap((p) => [
      `### ${p.role}: ${p.likelyTitle}`,
      `- Priority: ${p.topPriority}`,
      `- Pain: ${p.painHypothesis}`,
      `- Angle: ${p.planhatAngle}`,
      `- Pi workflow: ${p.piWorkflowExample}`,
      ...p.discoveryQuestions.map((q, n) => `${n + 1}. ${q}`),
      `- Objection: "${p.likelyObjection}" → ${p.objectionResponse}`,
      '',
    ]),
    businessCaseMarkdown(a, i),
    '',
    '## 30 / 60 / 90 rollout',
    ...a.rolloutPlan.flatMap((p) => [
      `### ${p.phase}: ${p.title}`,
      p.objective,
      ...p.deliverables.map((d) => `- [ ] ${d}`),
      `Modules: ${p.planhatModules.join(', ')}`,
      '',
    ]),
  ].join('\n');
}
