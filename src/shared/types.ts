export type Vertical =
  | 'FinTech'
  | 'Cybersecurity'
  | 'DevTools'
  | 'B2B SaaS'
  | 'Supply Chain / Ops'
  | 'IT & Governance';

export type PriorityTier =
  | 'Tier 1 — Hot'
  | 'Tier 2 — Active'
  | 'Tier 3 — Monitor';

export type PersonaRole =
  | 'CRO'
  | 'VP Customer Success'
  | 'VP Professional Services'
  | 'RevOps & CFO';

export type SignalCategory =
  | 'Stack Sprawl'
  | 'Usage / Outcome Pricing'
  | 'Exec Trigger'
  | 'CS/PS Scaling'
  | 'Handoff Friction';

export type SignalSource =
  | 'Careers & ATS'
  | 'Pricing Page'
  | 'Web & Stack'
  | 'Exec / News'
  | 'G2 & Reviews';

export interface DetectedSignal {
  id: string;
  category: SignalCategory;
  source: SignalSource;
  title: string;
  detail: string;
  strength: 'high' | 'medium';
}

export interface StackTool {
  name: string;
  layer:
    | 'CRM'
    | 'Customer Success'
    | 'Support'
    | 'PSA / Onboarding'
    | 'Billing / Usage'
    | 'BI / Comms';
  status: 'confirmed' | 'likely';
  frictionNote: string;
  /** Explains exactly how this stack item was detected or inferred. */
  howFound: string;
  /** Direct public URL where the tool mention was observed during a live scrape. */
  sourceUrl?: string;
}

export interface PersonaBrief {
  role: PersonaRole;
  likelyTitle: string;
  topPriority: string;
  painHypothesis: string;
  planhatAngle: string;
  piWorkflowExample: string;
  discoveryQuestions: string[];
  likelyObjection: string;
  objectionResponse: string;
}

export interface OutboundTouch {
  persona: PersonaRole;
  subject: string;
  email1: string;
  followUp: string;
  linkedInDm: string;
  coldCallOpener: string;
}

export interface RoiDefaults {
  estimatedArrM: number;
  currentNrrPct: number;
  aeCount: number;
  csmCount: number;
  psCount: number;
  currentStackAnnualK: number;
  manualHoursPerRepPerWeek: number;
  avgFullyLoadedHourly: number;
}

export interface RolloutPhase {
  phase: 'Days 1–30' | 'Days 31–60' | 'Days 61–90';
  title: string;
  objective: string;
  deliverables: string[];
  planhatModules: string[];
}

export interface ScoreBreakdown {
  /** 0-25: Point-tool sprawl across CRM, CS, PSA, Support */
  stackFragmentation: number;
  /** 0-25: Usage/consumption/outcome-based commercial model fit */
  outcomePricingFit: number;
  /** 0-25: Multi-stakeholder sales-to-onboarding-to-renewal complexity */
  handoffComplexity: number;
  /** 0-25: Hiring, exec changes, or expansion urgency */
  timingTrigger: number;
}

export interface AccountBrief {
  id: string;
  name: string;
  domain: string;
  hq: string;
  isAtlantaHub: boolean;
  vertical: Vertical;
  stage: string;
  employeesApprox: number;
  pricingModel: string;
  priority: PriorityTier;
  contextGapScore: number;
  scoreBreakdown: ScoreBreakdown;
  oneLiner: string;
  whyNowThesis: string;
  brokenHandoffSummary: string;
  unifiedPlanhatVision: string;
  signals: DetectedSignal[];
  currentStack: StackTool[];
  personas: PersonaBrief[];
  outbound: OutboundTouch[];
  roiDefaults: RoiDefaults;
  rolloutPlan: RolloutPhase[];
  sourceMode: 'curated' | 'live-ai' | 'live-heuristic';
  analyzedAt: string;
  fetchedPages?: string[];
}

export interface AnalyzeRequest {
  url: string;
  focusNote?: string;
}

export interface AnalyzeResponse {
  account: AccountBrief;
  meta: {
    pagesFetched: number;
    usedAi: boolean;
    durationMs: number;
  };
}
