# ContextGap — Planhat Mid-Market AE Territory & Deal Brief Engine

An interactive Mid-Market Account Executive workbench built for selling **Planhat OS** and **Pi** out of the Atlanta hub.

## What It Does

1. **Atlanta & US Mid-Market Territory Radar:** 12 deeply researched mid-market prospective accounts (6 Atlanta-headquartered + 6 high-intent US FinTech/Cybersecurity/DevTools targets) scored across 4 Planhat pillars:
   - **Stack Fragmentation** (CRM + CS + Support + PSA/Onboarding sprawl)
   - **Outcome & Usage Pricing Fit**
   - **Sales-to-Onboarding-to-Renewal Handoff Complexity**
   - **Timing & Hiring Triggers**
2. **Live Company URL Teardown:** Paste any prospect's domain (`ramp.com`, `snyk.io`, `linear.app`, etc.) to fetch public pages (homepage, pricing, careers/ATS), extract stack and hiring signals, and synthesize a full Planhat Deal Brief via Claude (with automatic deterministic fallback).
3. **Multi-Stakeholder Discovery Map:** Tailored hypotheses, Planhat OS angles, concrete **Pi** multiplayer workflow examples, discovery questions, and objection handling for **CRO**, **VP Customer Success**, **VP Professional Services**, and **RevOps & CFO**.
4. **POV Outbound Studio:** Signal-led Email 1, Follow-Up, LinkedIn DM, and 30-second Cold Call Opener per persona with inline editing and 1-click copy.
5. **Cost of Fragmentation ROI & 30/60/90 Rollout Builder:** Interactive business case calculator with editable Planhat investment placeholder, live payback/NRR math, executive Markdown/PDF export, and a phased 30/60/90-day deployment blueprint.

## Local Development

```bash
npm install
npm --prefix web install
npm run dev:server   # API on http://localhost:8080
npm run dev:web      # UI on http://localhost:5173
```

## Production Build & Cloud Run Deploy

```bash
npm run build
npm start
```

Set `ANTHROPIC_API_KEY` (optional) for Claude-powered live URL teardowns; without it, the live scraper still extracts public signals and synthesizes complete deal briefs deterministically.
