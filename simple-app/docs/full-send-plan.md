# Full send: plan and ownership

> **This is the plan, written before the work. `full-send-report.md` is what
> happened.** Read that one for results, for the numbers as measured rather
> than as estimated, and for the three things below that stayed unbuildable.
> Where the two disagree, the report is later and is the record.

Baseline captured before any work: legal homepage (375, 1440) and five legal
app screens. Gate 5 diffs against it.

## Ownership

| Worker | Owns these files | Runs parallel with |
|---|---|---|
| A | `client/src/themes/**`, `tailwind.config.ts`, `index.css`, `styles/tokens.css`, colour literals in app pages | C, D |
| B | `Dashboard`, `Approvals`, `Patterns`, report components: structure and interaction | nobody, runs after A merges |
| C | `client/src/content/**`, marketing copy, server-side user-facing strings | A, D |
| D | `scripts/make-vidimus-*`, `client/public/brand/**`, wordmark component | A, C |
| E | production proof | blocked, see below |

A and B both touch the app pages, so they are sequenced, not parallel. C and D
have near-zero overlap with A and run alongside it. I merge in order A, C, D,
then run B myself.

## Three things in the brief that cannot be built as written

1. **"Signed outside authority" as a dashboard figure.** Forbidden outright by
   `NOT_YET_CLAIMS.out-of-authority-detection`: "Nothing in the product
   inspects a signature against an authority limit. Do not imply after-the-fact
   policing of who signed what." The third figure stays `totalReviewed`, which
   is backed and is the denominator the other two are read against.
2. **"Zero Zane in the built bundle" (Gate 3).** One bundle serves both hosts,
   so `BRANDS` must carry both brands' names for the server to pick one per
   request. The reachable test is zero in the *rendered* page, which is run.
3. **Lighthouse 90+ (Gate 2).** Not installed; installing is a ~50MB download
   nobody authorised. The axe-equivalent audit already in `scripts/audit-a11y.ts`
   runs instead, and the gap is reported rather than papered over.

## Worker E is blocked, not deferred

The live run needs the demo account on `www.zanelegal.ai`. The local `.env`
holds the pre-rotation PocketBase password, production email reports
`configured: false, transport: none`, and OpenRouter credit state is unknown
from here. Driving a live customer-facing deployment with credentials I do not
have is not something to improvise. Reported as BLOCKED with the manual steps.
