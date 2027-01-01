# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (Express + Vite HMR) on port 3000
npm run build        # Build client (Vite → dist/public) + server (esbuild → dist/index.js)
npm run start        # Run production build
npm run check        # TypeScript type-check (no emit)
npm test             # Vitest in watch mode
npm run test:run     # Vitest single run
npm run test:coverage
npm run pb:setup     # Create PocketBase collections (run once after first deploy)
```

## Architecture

This is a full-stack TypeScript monorepo: one `package.json`, one `tsconfig.json` covering both `server/**` and `client/src/**`.

**Dev server**: `tsx --watch server/index.ts` starts Express, which authenticates with PocketBase, registers API routes, then mounts Vite as middleware (via `server/vite.ts`). All requests not matching `/api/*` fall through to Vite, which serves the React SPA. In production, Vite's output in `dist/public/` is served as static files instead.

**Path alias**: `@/` resolves to `client/src/` in both Vite (runtime) and TypeScript (type-check).

### Server

- `server/index.ts`: entry point, calls `initPocketBase()`, wires Express + Vite
- `server/pb.ts`: PocketBase admin client singleton; `initPocketBase()` authenticates and schedules token refresh every 30 min
- `server/routes.ts`: all API routes registered here via `registerRoutes(app)`
- `server/upload.ts`: Multer config, saves uploads to `./uploads/` with nanoid filenames
- `server/services/reviewOrchestrator.ts`: main pipeline: parse → **anonymise** → classify → compare → **de-anonymise** → persist results. Called async (fire-and-forget) from the `POST /api/review/:id` route.
- `server/services/piiAnonymiser.ts`: PII detection and anonymisation. Replaces party names (company, counterparty) and regex-detected PII (emails, phones, postcodes, IBANs, etc.) with placeholders **before** any LLM call. Entity map stored in `pii_sessions`. Call `anonymise()` before LLM, `deanonymise()` after.
- `server/services/auditLogger.ts`: Structured audit trail writer. `audit()` and `auditSync()` write to `audit_log` collection. Never throws, logging failures are non-fatal.
- `server/services/portfolio.ts`: `computePortfolio(companyId)` is the portfolio risk aggregation behind `GET /api/portfolio`. Lifted out of the route so the scheduled monthly report can call it without a request. Returns `null` when the company has no completed reviews.
- `server/services/monthlyReportSchedule.ts`: the scheduled monthly report send. See **Scheduled monthly report** below.
- `server/services/monthlyReportEmail.ts`: renders the report for an inbox (tables, inline styles, no webfont or script). The printable version lives in `client/src/lib/monthlyReport.ts`; both derive every figure from `shared/monthlyReport.ts` so they cannot disagree.
- `server/services/documentParser.ts`: PDF via `pdf-parse` (loaded with `createRequire` because it's CJS), DOCX via `mammoth`. Chunks text into ~2000-char blocks.
- `server/services/clauseClassifier.ts`: single LLM call to classify all chunks into up to 10 clause categories; returns one best chunk per category.
- `server/services/playbookComparison.ts`: per-clause LLM call comparing extracted text against the company's playbook rule; returns structured RAG output.

### Integration Layer (Google Drive + SharePoint)

Watch folder integrations that auto-review contracts dropped into a connected folder.

- `server/services/googleDriveService.ts`: Google Drive OAuth2, push channel registration (`drive.changes.watch`), folder listing, file download (including Google Docs export to DOCX).
- `server/services/sharePointService.ts`: Microsoft Graph API OAuth2, Graph subscription (webhook) registration, SharePoint site/library listing, file download.
- `server/services/integrationProcessor.ts`: Shared post-download logic: pattern match against prior contracts, update `integration_sync_log` at each stage, fire `runReview()`.
- Routes under `/api/integrations/google-drive/*` and `/api/integrations/sharepoint/*`: OAuth callback routes (no auth required on callbacks/webhooks), CRUD for watching/disconnecting.
- `client/src/pages/Settings.tsx`: Settings page with Integrations tab: connect, folder picker, disconnect, live sync log.
- `client/src/components/IntegrationStatusBadge.tsx`: Reusable connected/disconnected/error badge.

### Client

- `client/src/main.tsx`: React root, wraps app in `QueryClientProvider`
- `client/src/App.tsx`: React Router setup; redirects `/` to `/onboarding` if no company exists, `/dashboard` otherwise
- `client/src/lib/types.ts`: all shared TypeScript types + `CLAUSE_LABELS` map + `PLAYBOOK_DEFAULTS`
- `client/src/lib/api.ts`: typed `fetch` wrappers for every API endpoint
- `client/src/pages/Onboarding.tsx`: 5-step wizard (company profile → contract type → playbook calibration → approvers → confirm)
- `client/src/pages/Dashboard.tsx`: upload widget + document list; auto-refetches every 3s while any document is `PROCESSING`
- `client/src/pages/ReviewDetail.tsx`: renders per-clause RAG cards with expand/collapse; calls `saveFeedback` on Accept/Escalate/Dismiss

### Two brands, one deployment

One Node service, one PocketBase, one volume, one database serve two brands. Which brand a visitor sees is decided by the hostname they arrived on, resolved **per request from the `Host` header, on the server**, and handed to the client in the HTML.

| Brand | Hosts | Package default |
|---|---|---|
| `legal` | `zanelegal.ai`, `www.zanelegal.ai`, `app.zanelegal.ai`, `zsg-starter-production.up.railway.app` | `legal` |
| `business` | whatever `BUSINESS_HOST` names | `business` |

Anything else gets the legal brand.

**Review and decision data are shared across brands and are never forked.** The same contracts, reviews, clause outcomes, approvals and audit entries, in the same tables, whichever host wrote them. A brand changes the name on the page, the address the page is indexed under, the address an email comes from and the link inside it. It changes nothing a customer's work is recorded in. If you ever find yourself adding a `brand` column to a data table, stop: that is a second product, not a second brand, and it needs a conversation rather than a migration.

**Everything lives in `shared/brand.ts`.** One file, imported by the server and the client, holding the host mapping and each brand's name, wordmark, tagline, proposition, canonical domain, support address, From address, cookie domain and static assets.

**A brand's icons are brand strings too, and they leaked the longest.** The favicon, the 32px raster, the apple-touch icon, the web app manifest and the share card are all fields on `Brand` and all substituted into `client/index.html`. Three of those five links used to name the legal brand's files outright and a fourth was substituted from a field both brands set to `/favicon.svg`, so the business brand served Zane's symbol in the tab and on the iOS home screen, installed as an app called Zane, and unfurled every shared link as a card reading ZANE BUSINESS on navy, under alt text describing a Vidimus wordmark on sand.

Every copy guard in the project passed throughout, because none of it is copy. **There is no brand name in a PNG for a grep to find**, so the guard has to be on the rendered markup instead: `server/lib/__tests__/brandHtml.test.ts` asserts that no legal-brand asset path appears in a business-brand page, that every path a brand names exists on disk, and that each manifest names its own brand. If you add an asset, add it as a field and a substitution, never as a literal in `index.html`.

**The client is told its brand; it never decides.** `server/lib/brandHtml.ts` substitutes the brand into `client/index.html` per request and injects `window.__BRAND__`, which `client/src/lib/brand.ts` reads. It is a substitution rather than a `/api/brand` call because the crawler that reads the title and the Open Graph tags never runs a fetch, so those tags have to be right in the HTML as served. **Never read `window.location.hostname` to decide a brand.** That is a second resolver to keep in step with the first, and it is wrong for every alias the server knows about and the client does not.

**Two questions that look like one.** "Which brand is this host serving?" and "which address should this page be indexed under?" are different. `matchBrandId()` answers the second honestly, returning `null` for a host it does not know; `resolveBrandId()` applies the legal fallback and answers the first. An unrecognised host therefore shows the legal brand but canonicalises to *itself*, so a preview deployment does not tell a crawler it is production.

**Cookies are per brand, and this is not cosmetic.** The auth cookie was pinned to `domain: ".zanelegal.ai"`, which is never sent to a `*.up.railway.app` host, and `up.railway.app` is on the public suffix list so no `Domain` attribute can cover it. A brand with no domain of its own gets `cookieDomain: null`, meaning host-scoped. Get this wrong and login appears to succeed while every request after it arrives unauthenticated. `/api/health` reports the resolved `cookies.domain` per host for exactly this reason.

**CORS names both brands one origin at a time.** `brandOrigins()` builds the allowlist from the brand config. Do not replace it with a suffix match on `.up.railway.app`: that would let every project Railway hosts call this API with credentials.

**Mail has no `Host`.** A scheduled report runs from a timer and an approval request can be raised by the inbound-email pipeline, so neither can resolve a brand the usual way. Both use `brandForPackage()` on the company's package instead, via `server/lib/companyBrand.ts`. A `both` account gets the legal brand because something has to be chosen.

**Both brands currently send from `approvals@zanelegal.ai`** and differ only in the display name. A business sending domain has to be verified at the provider first, and an unverified sender is rejected outright rather than delivered unbranded, so a business-branded From is a DNS change away, not a config change away.

#### Adding a real domain later

Two steps.

1. In `shared/brand.ts`, add the hostname to that brand's `hosts`, set its `canonicalDomain` to the host it should be indexed under, and set `cookieDomain` to `.example.com` if sessions should span its subdomains.
2. `railway domain --service zsg-starter --port 8080 your-domain.com`, then add the DNS records it prints.

That is all. Nothing else reads a hostname.

**Generating a second Railway-provided domain is not something the CLI will do.** `railway domain` refuses once a service domain exists and just lists what is there. The API behind it has no such rule:

```
railway api 'mutation { serviceDomainCreate(input: { environmentId: "<env>", serviceId: "<service>", targetPort: 8080 }) { id domain } }'
```

#### What a brand owns, and how to rename one

A brand is two things and nothing else: **the strings in `shared/brand.ts`** and **one stylesheet in `client/src/themes/`**. The themes are `zane.css` (legal) and `vidimus.css` (business), named by each brand's `theme` field and selected by the server, which stamps `theme-<name>` on `<html>` through `brandHtml.ts`.

**Renaming a brand is two strings and a file.** `name` is what a reader sees, `wordmark` is the lowercase form the mark uses, and the stylesheet is whatever `theme` points at. Nothing else needs to change, because nothing else is allowed to know.

```bash
grep -rn "Vidimus" client/src server shared --include='*.ts' --include='*.tsx' \
  | grep -v 'shared/brand.ts\|__tests__\|/wordmark/'
```

That should return comments and nothing else. Two exclusions and why each is legitimate: the tests assert the brand's name on purpose, which is the point of having them, and `components/wordmark/` is drawn per brand, one component each behind a dispatcher that everything else imports. A hit anywhere else is a brand name that has escaped into code that should not know which brand it is rendering.

**The rule: no brand name, colour or font outside `brand.ts` and the theme files.** A colour literal in a page component is correct for the brand it was picked for and wrong for the other one, and because it is correct for the brand whoever wrote it was looking at, it is invisible until a second brand exists.

**Where this does not yet hold, stated plainly.** The page bodies are themed now. This paragraph used to say there were about 1,700 hex literals outside the theme files, concentrated in `ReviewDetail.tsx`, `FounderReview.tsx`, `Dashboard.tsx` and `Playbook.tsx`; there are **16**, and all of them are in the three files each brand draws for itself: `ZaneLogo.tsx`, `VidimusWordmark.tsx` and `LegalLanding.tsx`. A colour in one of those is that brand's own mark or its own page rather than a leak. `client/src/themes/__tests__/designSystem.test.ts` holds that list, fails when a fourth file grows a literal, and also fails when one of the three stops needing its excuse.

The RAG badges are done. `.rag-red`, `.rag-amber`, `.rag-green` and `.rag-grey` read `--risk-*` on a dark ground and `--sev-*` inside `.theme-light`, so all 21 uses follow the brand. The thing that made it more than a substitution, `.theme-light .rag-grey` wanting `#475569` where `--sev-neutral-fg` is `#64748B`, was settled by pointing it at `--body-ink-soft`, which is `#475569` on Zane exactly. That is the general move: when a literal does not match any existing role, the answer is a new role carrying the legal brand's value byte for byte, not the nearest role that already exists.

**Two things still hold the legal brand's values outside its theme file.** `index.css` has 23 literals in 13 rules, every one of them a control that paints the pages outside `.theme-light`: `.input`, the `.btn-secondary/ghost/danger` bases, `.clause-block`, `.copy-block` and the scrollbars, which together are sign-in, register and onboarding. Converting those means inventing the business brand's form controls, which is a decision to take deliberately rather than a substitution to make in passing. And `:root` still holds Zane's four font families, `Satoshi`, `Source Serif 4`, `Syncopate` and `JetBrains Mono`.

**The theme contract.** Both files must declare the same variable names. A name in one and not the other is a component painting with an empty value on one brand only, which is how the whole Vidimus interface stayed in Satoshi: `--font-sans` was declared in `zane.css` and not in `vidimus.css`, and `body` is `font-sans`. `client/src/themes/__tests__/themes.test.ts` holds the contract, the per-brand contrast measurements and a guard against declaring the same variable twice in one scope.

**Severity has one vocabulary, `--sev-*`,** declared per theme in every scope. It used to have two: Tailwind's `severity.*` colours read `--sev-*` from `styles/tokens.css`, the same on both brands, while the theme files declared a parallel `--severity-*` set read only by four `.rag-pill-*` rules no component used. Every contrast correction written for Vidimus reached nothing. If you add a severity band, add all four, `red`, `amber`, `green` and `neutral`, to every scope in both themes; neutral was missing everywhere and the test now fails if a scope declares some bands and not others.

**`zane.css`'s first block is `:root` from `index.css`, verbatim.** That is deliberate and it is what makes the legal brand provably unchanged by the theme work. Do not hand-edit it, do not derive a value in it, and do not re-declare one of its names lower in the file: a second copy is harmless while the two agree and a silent divergence the moment somebody edits one.

**Specificity, twice learned.** `.theme-zane` and `:root` have equal specificity and `@import` must come first in a file, so `:root` always came later and always won; the selector is `html.theme-*` for that reason. And `AppLayout` puts `.theme-light` on `<main>`, so each theme also needs a nested `html.theme-* .theme-light` scope or the application renders in the other brand's colours inside its own frame.

**Fonts are self-hosted, and the test enforces it.** Faces are declared once in `index.css` and served from `client/public/fonts`. No `fonts.googleapis.com`, no `fonts.gstatic.com`: a webfont fetched at render time is a third-party request on every page load and tells somebody else who is reading the site.

**Verifying a theme change needs a browser, not a stylesheet.** `npx tsx scripts/verify-themes.ts` loads both hosts and reports what actually computed. It exists because a symmetric, valid stylesheet still proves nothing about the page: during this work every CSS edit appeared to do nothing for an hour because the server was serving a stale `dist/public` build rather than Vite.

**Dark mode is declared and not wired up.** Both themes carry a dark scope and it reaches the application body, which took two changes because `AppLayout` puts `.theme-light` on `<main>`: the selector is `html.theme-X.dark, html.theme-X.dark .theme-light`, at (0,3,1), which beats the light canvas at (0,2,1), and the block is last in the file. `npx tsx scripts/verify-dark.ts` forces the class in a browser and reports what actually moves, which is the only way to know; a test asserts there is still no toggle and no provider, so that nothing starts serving it by accident.

A trap that has already cost one debugging session: a scope that redeclares a colour must redeclare its `-rgb` twin as well. Tailwind's opacity modifiers read only the triple, so a dark scope that set `--accent-ink` and not `--accent-ink-rgb` left every `text-accent-ink` painting the light theme's value. The contract test checks hex and channel agree in every scope.

#### Inbound email and brand

**The address is brand-independent, deliberately.** Every company has one
`{slug}@inbox.zanelegal.ai` address (`INBOUND_EMAIL_DOMAIN`), whichever package
it holds, and one Mailgun route delivers all of it to
`POST /api/inbound-email`. Recipient-to-company resolution, sender
authorisation and signature verification are all keyed on the address and the
company, never on a hostname. A second inbound domain would mean a second
Mailgun route and a second set of DNS records to buy nothing: the address is
infrastructure, like the shared sending domain.

**The replies were not, and that was a bug.** Three inbound paths answer a
customer by email, and all three named the legal brand regardless of who had
written in: `emailReview.ts`, `emailQuestion.ts` and `draftGenerator.ts`. A
business-package company that forwarded a contract got back a message signed
"Zane", linking to the legal host and quoting the legal brand's support
address. All three now resolve the company's brand once per handler through
`companyBrandRecord()` in `server/lib/companyBrand.ts` and use it for the
sign-off, the link domain and the support address.

Two things that caught this out and are worth knowing. `buildResultText()` in
`emailReview.ts` signs the review summary and is a pure function with no
company in scope, so it takes the brand name as a parameter. And
`GENERAL_REFUSAL` in `emailQuestion.ts` was a module constant with the
sign-off baked in; a constant cannot know which brand is replying, so it is now
a function of the brand name.

#### Packages

Separate from brand. Brand is which door someone came in through; **package** is what their company bought, stored on `companies.package` as `legal`, `business` or `both`.

An empty value means `both`, and that default is load-bearing: every company predates the field, so anything else would have taken a page away from existing customers the moment the business host went up. `packageOf()` in `shared/brand.ts` is the only place that normalisation lives; never compare the raw column.

`featuresFor()` maps a package to three flags, read by the navigation (`AppLayout.tsx`), the route guards (`RequirePackage` in `App.tsx`) and the report, all through `usePackage()` so they cannot disagree:

| Feature | `legal` | `business` | Covers |
|---|---|---|---|
| `executive` | no | yes | Portfolio Risk, and the board pack and monthly report exports on it |
| `bulkReview` | yes | no | `/app/legal/bulk-review` |
| `playbookEditing` | yes | no | `/app/legal/playbook` |

Note there is no `/executive` route and never has been. The executive surface **is** the Portfolio page plus its two export buttons, so that is what `executive` gates.

**This is not a security boundary.** The API does not enforce packages and the page components are in the bundle either way. It stops a customer being shown something they did not buy; it does not stop them reaching it. If it ever needs to be a boundary, the enforcement goes on the routes in `server/routes.ts`.

### Public marketing site

The pages anyone can reach without signing in: `/`, `/security`, `/privacy`, `/terms`, `/case-study`, `/resources/*`, and a 404 for everything else.

**There are two homepages**, chosen by brand at `/`. `Landing.tsx` is the finance-first page and serves the business brand; `LegalLanding.tsx` is the pre-October page restored from commit `320ef74` and serves the legal brand. Both are the same path: giving the legal homepage its own URL would put a second address on the same page for a crawler to index.

Their copy is arranged differently and deliberately so. `Landing.tsx` holds none of its own strings; `LegalLanding.tsx` still holds its copy inline, because moving 660 lines of strings in the same pass that audited every sentence in them would have made a diff where a reworded line and a relocated line looked identical. Its claims manifest and the full before-and-after record of that audit are in `content/homepageLegal.ts`. Move the copy out when that page next gets structural work.

**Copy lives in `client/src/content/`, never in JSX.** Three files:

| File | Covers |
|---|---|
| `homepage.ts` | Every string on `/`, declared in the order the sections appear |
| `security.ts` | The security page, including what the product does **not** do |
| `legal.ts` | Privacy notice and website terms, both drafts behind a banner |

The legal pages mark two different kinds of unfinished and must keep them apart. `[TODO: ...]` is a **blank**, a fact missing from the final text, and it renders highlighted so a draft cannot look finished. `[REVIEWER: ...]` is an **instruction** to whoever is reviewing it, and is stripped before rendering: a visitor reading a privacy notice should not be shown the worklist behind it. `outstandingGaps()` counts only blanks and the banner reports that number; `reviewerChecklist()` returns the instructions. If you add a marker, use the right one, and never leave an instruction as a TODO.

A component that hardcodes a sentence is a bug. The point is that the whole site can be read and reviewed without opening a single `.tsx` file.

**Section order** is `SECTION_ORDER` in `homepage.ts`. `Landing.tsx` renders against that list rather than fixing the sequence in markup, so reordering the page is a change to one array:

`hero → problem → how-it-works → for-finance → for-legal → why-now → start → security → about → cta`

Sections whose layout has outgrown the shared `Section` shell move to their own component and are registered in `GRADUATED` in `Landing.tsx`; each then owns its own background tone.

**The claims register is the rule that matters.** Any sentence on the public site stating what Zane does must map to an entry in `ALLOWED_CLAIMS` in `client/src/content/claims.ts`. If it does not map, do not write it.

Claims carry an optional `brand` of `legal`, `business` or `both`, defaulting to `both`. This is **not** about truth: both brands run the same code against the same database, so every claim is true on both. It records which brand's pages a line belongs on. Only two entries are scoped today, both because they name a screen the other brand's default package does not include: `portfolio-total-value` names the board pack, and `playbook-baseline` ends "and can be edited". `NOT_YET_CLAIMS` is deliberately **not** scoped, because a thing that is not true is not true on either host.

- Each allowed claim carries `provenBy`: the file and line that make it true. Open it and check before editing the claim.
- Many carry a `limit` recording what a copywriter must not over-reach into. Those limits exist because the over-reach already happened once.
- `NOT_YET_CLAIMS` is the other half: roadmap items that must not appear as product claims, each with the wording to use instead.
- Sections name the claims they depend on in a `claims` array. `referencedClaims()` resolves them and throws at module load on an unknown id, so copy that outruns the register fails fast rather than shipping.

When a feature changes, the claim moves with it in the same commit. The register is only worth having if it cannot drift from the code.

**House rules for the copy.** British English. No em dashes, use commas, full stops or colons. Write "building Zane", never "founder" or "CEO". Never name the employer; "in-house at a UK private healthcare group" if the day job comes up at all. State no timing figure: nothing in the schema or the orchestrator records a review duration.

**Screenshots** are real captures of the seeded demo account, produced by `scripts/capture-screenshots.ts`, which masks every email address before the shutter. Re-run it rather than editing images by hand. `scripts/make-image-variants.ts` produces the narrow `srcset` companions.

### Database (PocketBase)

PocketBase runs as a **separate service** (Railway or local). The Express server communicates with it via the `pocketbase` JS SDK in admin mode.

**Collections**: `npm run pb:setup` creates **55** — 54 via `ensureCollection()` plus `users`, which takes a dedicated auth-collection path in `scripts/setup-pocketbase.ts`. **36 of those are referenced by code**; the remaining 19 are listed at the end of this section.

Recount after adding or removing a collection. The trailing quote matters: without it the function's own definition is counted too, which happens to give 55 today and would quietly drift.

```bash
grep -c 'ensureCollection("' scripts/setup-pocketbase.ts
```

That prints the `ensureCollection()` calls (54). Add 1 for `users` to get the total.

*Core*

| Collection | Purpose |
|---|---|
| `users` | Auth: email, passwordHash, name |
| `companies` | Company profile (sector, jurisdiction, workflow type, risk appetite) |
| `company_regulations` | Detected applicable regulations per company |
| `team_invites` | Pending invitations, consumed at registration |
| `access_requests` | Submissions from the public "Request access" form |

*Playbook and governance*

| Collection | Purpose |
|---|---|
| `playbook_rules` | Clause positions per company (preferred, fallback, red line) |
| `company_rules` | Proposed company rules awaiting approve/reject via `/api/company-rules` |
| `approval_thresholds` | Value thresholds that route a contract to an approver |
| `governance_triggers` | Non-value conditions that force escalation |
| `approval_contacts` | Escalation email recipients |

*Documents and review*

| Collection | Purpose |
|---|---|
| `uploaded_documents` | Contract documents with metadata |
| `extracted_clauses` | Individual clauses parsed from documents |
| `review_results` | RAG analysis output per clause |
| `ancillary_documents` | Supporting files (evidence, audio, etc.) |
| `litigation_intakes` | Multi-stage litigation intake form state |
| `pii_sessions` | Reversible entity maps from the PII anonymisation pipeline |

*Decisions and approvals*

| Collection | Purpose |
|---|---|
| `decision_events` | The moat layer: structured human-judgment capture |
| `approval_requests` | One record per routed escalation awaiting an approver's decision |
| `user_feedback` | User actions on review results |
| `override_signals` | Captured when a user overrides Zane's RAG verdict |
| `false_positive_signals` | Captured when a user marks a finding a false positive |
| `outcome_deltas` | Per-clause difference between what was advised and what was signed |

*Email intake*

| Collection | Purpose |
|---|---|
| `inbound_emails` | Accepted inbound mail, awaiting or after processing |
| `inbound_rejections` | Silent log of unverified or unauthorised inbound mail |
| `email_threads` | Thread persistence for contextual replies |
| `negotiation_events` | Structured negotiation moves parsed from email threads |

*Intelligence and synthesis*

| Collection | Purpose |
|---|---|
| `detected_patterns` | L2 outcome memory: persisted patterns from lawyer feedback |
| `playbook_synthesis_pages` | L3 synthesis: per-clause trend synthesis |
| `company_knowledge_pages` | L3 synthesis: company negotiation knowledge |
| `regulatory_synthesis_pages` | L3 synthesis: regulatory knowledge pages |
| `regulatory_framework_verifications` | Per-framework verification status; no row means unverified |

*Integrations, team, audit*

| Collection | Purpose |
|---|---|
| `integration_configs` | OAuth tokens + watch folder config per provider (Google Drive, SharePoint) |
| `integration_sync_log` | Per-file sync audit trail from watch integrations |
| `team_briefing_documents` | Generated briefings for incoming team members |
| `new_hire_context_periods` | Window during which a new joiner gets extra review context |
| `audit_log` | Append-only trail of significant Zane actions. **Not immutable**: see the Tenancy section, and `ALLOWED_CLAIMS.audit-trail` in `client/src/content/claims.ts` for why that word must not be used |

**Created but never referenced in code (19).** Schema that was provisioned ahead of features that did not land, or that moved elsewhere. Check before reusing a name, and do not assume a collection is wired up because `pb:setup` creates it:

`claim_assessments`, `clause_analyses`, `contract_versions`, `contracts`, `contradiction_findings`, `counterparties`, `escalation_contacts`, `escalation_records`, `integration_connections`, `integration_events`, `outcomes`, `panel_firms`, `playbook_clauses`, `playbook_templates`, `playbook_update_suggestions`, `playbooks`, `privilege_vault`, `regulatory_provisions`, `regulatory_sources`

**Field name conventions**: PocketBase auto-provides `id`, `created`, `updated`. API responses alias `created` → `uploadedAt`/`createdAt` and relation ID fields to `*Id` names (e.g. `company` → `companyId`) via the mapper functions in `routes.ts`.

**Bootstrap**: Run `npm run pb:setup` once after deploying PocketBase to create all collections. Safe to re-run, existing collections are skipped.

**Dev setup**: Start PocketBase locally (`./pocketbase serve`), set up an admin account at `http://localhost:8090/_/`, then run `npm run pb:setup` to create collections.

### Scheduled monthly report

The monthly legal report is both exported on demand from the Portfolio page and emailed on a schedule. `server/services/monthlyReportSchedule.ts` runs hourly from `server/index.ts`.

**Two renderers, one set of figures.** `shared/monthlyReport.ts` derives every number; `client/src/lib/monthlyReport.ts` renders it for print and `server/services/monthlyReportEmail.ts` for email. Print and email are genuinely different media (an email client strips `<style>`, ignores `@font-face` and will not lay out flexbox), so the markup is not shared, but the arithmetic is. Do not compute a report figure anywhere else.

| Thing | Where |
|---|---|
| Switch | `MONTHLY_REPORT_SEND` must be `on` / `true` / `1` / `yes`. **Off by default**, including when set to `off`. |
| When | Hourly check; sends once the 1st of the month at 07:00 server time has passed. A server down across the window still sends when it returns, because the check is a timestamp comparison, not a cron match. |
| Period | The month that has just **closed**, not the current one. `endOfPreviousMonth()` builds the model as of the last instant of the previous month, so a report landing on 1 November is about October. |
| Recipients | `approval_contacts` rows whose role is in `MONTHLY_REPORT_ROLES` (`CFO`, `GC`), deduplicated by address. No contacts, no send. |
| Not sending twice | The period is **claimed in `audit_log` before** the send (`monthly_report_scheduled`, `entityId` = `YYYY-MM`), then the outcome is recorded (`monthly_report_sent` / `monthly_report_failed`). Claim-first loses a report when a send fails; send-first duplicates one hourly for a month when the claim write fails. The first worst case is the better one. |
| Never claimed | When email is unconfigured, or the report is empty, or there are no recipients: nothing is claimed, so the period still goes out once the cause is fixed. |
| Skipping a month | `--suppress=YYYY-MM --apply` writes `monthly_report_suppressed` for every company. Idempotent, and the recorded reason says no send occurred. |
| Re-sending a month | `--authorise-resend=YYYY-MM --apply` writes `monthly_report_resend_authorised`. **Never delete the claim record**: removing a row from `audit_log` so the system can repeat an action is what would make the product's "immutable log" untrue. |

Catch-up is deliberately unbounded: turning the switch on mid-month sends the previous month's report immediately, correctly labelled but late. Run the script first to see which period that is, and `--suppress=YYYY-MM` to close that period off instead. Suppression writes `monthly_report_suppressed`, a **different action** from the one a real send writes, so a skipped month can never be read as a delivered one.

The period gate counts rather than orders: a period is closed while `monthly_report_scheduled` plus `monthly_report_suppressed` outnumber `monthly_report_resend_authorised`, and each authorisation releases exactly one. Outcome records (`_sent`, `_failed`) are deliberately excluded, or a failed send would release its own claim and the next hourly tick would re-send to everyone who already received it. Counting avoids resolving "most recent" from timestamps, which PocketBase ordering has not been dependable about here. `isPeriodClosed()` is pure and tested.

```bash
npx tsx scripts/send-monthly-report.ts --recipients   # who would be written to
npx tsx scripts/send-monthly-report.ts                # dry run, claims and sends nothing
npx tsx scripts/send-monthly-report.ts --preview      # render the email to report-preview/
npx tsx scripts/send-monthly-report.ts --apply        # send
```

`--force` skips the day-of-month check but **not** the per-period claim, so a forced run still cannot double-send.

Gotcha, already paid for once: `approval_requests` has no `companyId` field, only `company` as plain text, and carries neither the contract name nor the counterparty (those live on `uploaded_documents` and are joined by id). A filter naming `companyId` makes PocketBase reject the whole query.

### Tenancy: Zane is single-tenant

**One company per deployment. This is the design, not a stage it is passing through.**

`getCompany(ownerEmail)` resolves a company by demo-account map, then by owner email (`role_in_contracts` stores the owner), and finally falls back to returning the only company when exactly one exists. That last fallback is the normal path in practice.

**The two onboarding routes do not agree with each other, and one of them contradicts this decision:**

| Route | Behaviour |
|---|---|
| `POST /api/quick-setup` | Collects **all** companies, creates the new one, then deletes every one it collected. Single-tenant. |
| `POST /api/company` | Deletes **only the caller's own** company, matched on `OWNER_FIELD`. Its inline comment says "Multi-tenant mode". |

`POST /api/company` was written for a multi-tenant model that the product is not pursuing. Treat it as the odd one out rather than as a signal of intent, and do not build on its per-owner behaviour. If it is ever reconciled, reconciling it toward single-tenant is the direction.

**What this means when you touch the code:**

- The `company` relation on most collections is a **scoping convention, not a security boundary**. It keeps queries correct and would be the foundation of real multi-tenancy, but nothing underneath it enforces separation.
- **No PocketBase API rules exist anywhere in this project.** `grep -rn "listRule\|viewRule\|createRule\|updateRule\|deleteRule" server scripts` returns nothing, and `scripts/setup-pocketbase.ts` passes only `{name, type, fields}` to `ensureCollection`. PocketBase defaults unset rules to superuser-only, and `server/pb.ts` authenticates the shared singleton as superuser for every server operation. So the one credential the app always holds can read, update or delete any row in any collection.
- Therefore **every tenancy guarantee is application-level**, living in route handlers and nowhere else. A route that forgets to scope its query has no second line of defence.

**Still scope new routes by company.** Not because a second tenant exists today, but because these are also correctness and blast-radius guards, and they are what would have to hold if the product ever goes multi-tenant. Use the existing helpers rather than hand-rolling:

- `assertOwnsDocument(userId, documentId, companyId)` — throws on mismatch.
- `requireDocumentAccess(req, res, documentId)` — resolves the caller's company, asserts ownership, and on failure sends the response and returns `null`, so the caller is `const company = await requireDocumentAccess(...); if (!company) return;`. It answers **403 for both a foreign document and a missing one**, deliberately: distinguishing them turns the id space into an existence oracle.
- Queries against `audit_log` go through `buildAuditFilter()` in `server/lib/auditFilter.ts`, which always emits the company predicate and validates caller-supplied values against strict patterns. PocketBase filters are plain strings, so **never interpolate a request value into one** — a value containing a double quote closes the literal and appends its own predicate. Validate against a pattern, as `buildAuditFilter` and the approvals route do.

**Known consequences of single-tenant mode, accepted deliberately:**

- Any authenticated user can wipe every company by calling `POST /api/quick-setup`. There is no admin gate on onboarding.
- `POST /api/quick-setup` adopts the `pendingDocumentId` from the request body with no ownership check. It cannot have one: at that point in onboarding the caller owns nothing yet, which is the purpose of the call.
- `user_registered` and `user_login` audit entries carry no company and so do not appear in the company audit view.

If this ever becomes multi-tenant, the above three are the first things that break, and PocketBase API rules are the fix to reach for before adding more per-route checks.

### LLM (OpenRouter → Claude)

Set `OPENROUTER_API_KEY` in `.env`. The review pipeline makes two types of LLM calls:
1. **Classify** (`clauseClassifier.ts`): one call per document, returns JSON array mapping chunk indices to clause categories.
2. **Compare** (`playbookComparison.ts`): one call per clause category found, returns structured JSON with `ragStatus`, `clauseSummary`, `whyItMatters`, `recommendedAction`, `suggestedFallback`, `escalationRequired`, `escalationTrigger`, `businessSummary`, `confidence`.

Both calls expect the model to return JSON inside the response text; parsing uses a regex to extract the first `{...}` or `[...]` match.

### Environment

```
POCKETBASE_URL=http://localhost:8090          # or Railway URL in production
POCKETBASE_ADMIN_EMAIL=admin@zane.local       # local dev only, see below
POCKETBASE_ADMIN_PASSWORD=changeme1234        # local dev only, see below
OPENROUTER_API_KEY=sk-or-...
JWT_SECRET=<48 random bytes>                  # REQUIRED in production, see below
APP_URL=https://www.zanelegal.ai              # the LEGAL brand only, see below
BUSINESS_HOST=                                # the host that means the business brand
```

`APP_URL` names the legal brand and only the legal brand: it is one value and the deployment serves two, so the business brand takes its email links from `BUSINESS_HOST`. `BUSINESS_HOST` is a bare hostname, read at request time rather than at boot, and leaving it unset is a supported state in which every host serves the legal brand exactly as before. See "Two brands, one deployment" above.

**The server refuses to start in production without real credentials.** Two checks run at the top of `server/env.ts`, before anything binds a port, and both are reported in one run so a misconfigured deployment learns everything at once.

| Variable | Production rule |
|---|---|
| `JWT_SECRET` | Must be set, and must not be the old committed default `zane-dev-secret-change-in-production`. |
| `POCKETBASE_ADMIN_EMAIL` / `_PASSWORD` | Both must be set, and neither may be the published pair `admin@zane.local` / `changeme1234`. |

The PocketBase pair authenticates the client behind **every** database operation, and with no API rules in the project (see Tenancy) it is equivalent to full access to every row. The two are published in this file and in `.env.example`, so treat them as public: if they are in use on a real instance, change the superuser's password in the PocketBase admin UI first, because editing the variables alone leaves the old password working.

`server/lib/jwtSecret.ts` resolves the signing secret. In development it generates one and caches it in `.jwt-secret.local` (gitignored, mode 600) so watch-mode restarts do not sign you out. `server/lib/pbCredentials.ts` resolves the admin pair, falling back to the documented local values in development with a warning, because unlike the JWT secret they cannot be generated: they must match the superuser created in the PocketBase admin UI. Neither module keeps a fallback constant for production.

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Setting or changing it invalidates every existing session, which is the point when rotating.

The production guard keys off `NODE_ENV === "production"`, so confirm that variable is actually set on the host. Without it a deployment would silently take the development path and generate a fresh secret on each boot, signing everyone out on every deploy. That fails safe rather than open, but it is not what you want.

### Email DNS: what is actually missing

Verified against live DNS on 7 November 2026 and unchanged when re-checked on 26 December 2026. `zanelegal.ai` publishes **no Resend records at all**: no SPF, no DKIM at `resend._domainkey`, no DMARC, and nothing on `send.zanelegal.ai`. So even once `RESEND_API_KEY` is set, the sending domain is unverified and every send returns **403**. Two separate blockers, not one.

**The records cannot be written in advance.** Resend generates the DKIM keypair per domain when the domain is added, and the MX value embeds the SES region the account is assigned. They are outputs of adding the domain in Resend, not inputs to it. The order is: add the domain in Resend, read the records it produces, publish those, then verify.

**Verify the subdomain, never the root.** `zanelegal.ai` MX points at `smtp.google.com`: Google Workspace carries the mail. Adding Resend's MX at the root would break the inbox. Use `send.zanelegal.ai`, which is also Resend's own recommendation.

**DNS is Namecheap BasicDNS** (`dns1/dns2.registrar-servers.com`). No API token exists in this repo or the environment, so records are added by hand in the Namecheap dashboard. Namecheap's Host column takes the name *relative to the domain*, so `send` and `resend._domainkey`, not the fully-qualified names Resend displays.

**The four records, and where each value comes from.** Only the first is knowable in advance; the rest are generated when the domain is added in Resend. Namecheap's Host column takes the name *relative to* the domain, which is the column on the right.

| # | Type | What Resend shows | Namecheap Host | Value |
|---|---|---|---|---|
| 1 | MX | `send.zanelegal.ai` | `send` | `feedback-smtp.<region>.amazonses.com`, priority 10. The region is assigned to your Resend account; read it off the screen, do not guess it. |
| 2 | TXT | `send.zanelegal.ai` | `send` | `v=spf1 include:amazonses.com ~all` |
| 3 | TXT | `resend._domainkey.send.zanelegal.ai` | `resend._domainkey.send` | `p=MIGfMA0GCSq…` — the DKIM public key, generated per domain. Long, and Namecheap will accept it in one field. |
| 4 | TXT | `_dmarc.zanelegal.ai` | `_dmarc` | `v=DMARC1; p=none;` to start. Optional for verification, wanted for deliverability. |

Two traps, both of which have already cost a session here. Namecheap's BasicDNS does **not** bump the zone's SOA serial when a record is edited, so an unchanged serial proves nothing about whether a change saved; check by querying `dns1.registrar-servers.com` directly. And records have gone missing after a save in that panel before, so re-query after saving rather than trusting the screen.

**Changing the sending domain means changing `SMTP_FROM`.** It defaults to `Zane <approvals@zanelegal.ai>`. Verify `send.zanelegal.ai` and it must become `Zane <approvals@send.zanelegal.ai>` or sends are still refused. This fails safe rather than silently: `sendingDomain()` reads the domain out of `SMTP_FROM`, and `isEmailUsable()` refuses when that domain is not verified at the provider, so the monthly report claims no period and the mismatch shows in `/api/health` under `email.verification.sendingDomain`.

Separately, `inbox.zanelegal.ai` (the configured `INBOUND_EMAIL_DOMAIN` for Mailgun) has no MX and no TXT either, so inbound email is not set up on this deployment.

### Hosting region and backups

**Customer data is in the Netherlands.** Migrated from `us-west2` on 7 November 2026. Both volumes report `europe-west4-drams3a` and both services report EU West, verified against the Railway API rather than config, which is the only source of truth: the repository pins no region anywhere.

**Moving region is two commands.** `railway service scale --service X eu-west=1 us-west=0` moves the service **and migrates its volume**: `MIGRATING`, then `READY` in the new region, contents intact. Railway volumes are **not** region-bound, despite `railway volume update` offering no region option. No deletion, no restore, no irreversible step, and rollback is the same two commands in reverse. About 11 minutes of downtime for both services.

`docs/region-migration-runbook.md` has the verified procedure, the verification steps and the rollback. It was rewritten after the move: the earlier version prescribed deleting and recreating each volume, which would have destroyed the live database to no purpose.

**The review path still leaves the EEA.** Contract text goes to OpenRouter and on to Anthropic, both US companies, so a review is still a transfer out. `ALLOWED_CLAIMS.data-residency` carries that as its limit: say contracts are stored and processed in the EEA, never that data does not leave it.

**Backups are off-site and in the EEA.** PocketBase takes the database daily at 03:00 UTC, keeping 7, to Railway object storage in `ams` (Amsterdam). `server/services/uploadsBackup.ts` copies uploaded files to the same bucket at the same hour. Both verified; the database restore has been rehearsed and the file-side has not.

Before taking any manual backup: PocketBase runs in **WAL mode**, so a raw file copy taken while it is writing can be torn. Its own backup checkpoints first (the `-wal` files inside an archive are zero bytes), so use `pb.backups.create()` rather than copying the volume, and no downtime is needed. The Railway CLI **refuses file deletion from an agent**, though volume deletion is permitted.

### Rotating credentials

Every secret below is reachable from the CLI except the two marked dashboard-only. Nothing here should ever print a secret: pipe it.

**The PocketBase superuser pair.** Change it in PocketBase *first*, then in Railway. Editing the variable alone leaves the old password working, which is the failure that makes a leak look fixed when it is not.

```bash
railway run --service zsg-starter -- npx tsx scripts/rotate-pb-password.ts --out /tmp/pw
railway variable set --stdin POCKETBASE_ADMIN_PASSWORD --service zsg-starter < /tmp/pw
rm -P /tmp/pw
```

`rotate-pb-password.ts` generates the new value itself, proves the new password authenticates **and that the old one is refused**, and never prints either. Setting the variable triggers a redeploy; between the two commands the running app holds a stale credential, so do not pause in the middle. Afterwards the new password is readable in the Railway dashboard, which is the only place a human can get it.

**The bucket.** `railway bucket credentials --bucket zane-backups --reset --yes --json`, then pipe `accessKeyId` and `secretAccessKey` into `S3_ACCESS_KEY` and `S3_SECRET`.

**This breaks PocketBase's scheduled backups and nothing tells you.** PocketBase stores its own copy of the S3 credentials in its settings, so resetting the bucket leaves that copy stale. The app's uploads backup keeps working, because it reads the environment, while `/api/health` starts reporting `backups.error: 403 SignatureDoesNotMatch` and the nightly database backup silently stops. Re-point it in the same sitting:

```bash
railway run --service zsg-starter -- npx tsx scripts/enable-s3-backups.ts --apply --test
```

`--test` takes a real backup and confirms it reached the bucket, which is the only thing that distinguishes configured from working. Note the useful side effect of the breakage: a 403 from the old credential is proof the reset actually revoked it.

**`JWT_SECRET`.** `node -e "..."` into a file, pipe it in, delete the file. Invalidates every session, which is the point when rotating.

**Dashboard-only, no API reachable from here:** `OPENROUTER_API_KEY` (openrouter.ai → Keys) and `COMPANIES_HOUSE_API_KEY` (Companies House developer hub). Create the new key, set the variable, then delete the old key — in that order, so there is no window with no working key.

### Email: configured is not the same as working

`isEmailConfigured()` answers "is a key set". Any non-empty string passes. `RESEND_API_KEY` was once set to the literal placeholder from a copy-pasted command and for three minutes production reported `transport: "resend", configured: true` with nothing deliverable.

So there is a second question, answered by asking the provider:

| Function | Means |
|---|---|
| `isEmailConfigured()` | a key is set (sync, no network) |
| `emailVerification(force?)` | the provider's verdict, cached 15 min (`valid` / `invalid` / `unreachable` / `unchecked`) |
| `isEmailUsable(force?)` | key accepted **and** the sending domain verified |
| `emailBlocker(force?)` | one line saying why not, or `null` |

**`unreachable` is not `invalid`.** A DNS blip is not evidence of a bad key, so it is never recorded as one, and it is never read as permission to proceed either. Only a provider answer that is not a 5xx counts as a rejection.

**A valid key is not a working send.** Resend answers `/domains` 200 for any good key, then refuses the send with 403 when the from-domain (taken from `SMTP_FROM`) is not verified in its dashboard. `isEmailUsable()` requires both. If the domain list cannot be parsed it fails soft and does not block.

The scheduled monthly report calls `emailBlocker(true)` with a **forced** re-check before it claims a period, because a claim cannot be undone. Anything other than fully usable means nothing is claimed and the next hourly tick retries. `/api/health` reports the cached state under `email.verification`, and boot logs a loud error when a key is set but rejected.

Optional:
```
OPENROUTER_MODEL=anthropic/claude-sonnet-4-5
SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_PORT, SMTP_FROM, APP_URL
MONTHLY_REPORT_SEND=on    # emails the monthly report. Off unless explicitly on.
```

Integration (required for Drive/SharePoint watch folders):
```
APP_URL=https://yourapp.railway.app
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://yourapp.railway.app/api/integrations/google-drive/callback
MICROSOFT_CLIENT_ID=...
MICROSOFT_CLIENT_SECRET=...
MICROSOFT_TENANT_ID=...
MICROSOFT_REDIRECT_URI=https://yourapp.railway.app/api/integrations/sharepoint/callback
```

### Railway Deployment

Two services:
1. **App service**: Node.js, runs `npm start`
2. **PocketBase service**: Docker image `ghcr.io/muchobien/pocketbase:latest`, persistent volume at `/pb/pb_data`, port 8090

After deploying PocketBase:
1. Visit `https://your-pb.railway.app/_/` to set admin credentials
2. Run `npm run pb:setup` with the Railway PocketBase URL to create collections
3. Set `POCKETBASE_URL`, `POCKETBASE_ADMIN_EMAIL`, `POCKETBASE_ADMIN_PASSWORD` on the app service
