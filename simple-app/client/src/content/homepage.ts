/**
 * Homepage copy, in one place.
 *
 * No copy is hardcoded inside a homepage component. Every component imports
 * from here, so the whole page can be read, reviewed and rewritten without
 * opening JSX.
 *
 * Sections are declared in the order they appear. The ids are the anchor
 * targets the nav links to, so a reorder is a change to SECTION_ORDER rather
 * than a hunt through markup.
 *
 * Every line that states what the product does must map to an entry in
 * ALLOWED_CLAIMS in ./claims. Where a section leans on a claim, name it in
 * that section's `claims` array so the link survives a rewrite.
 *
 * Positioning note: this page is written finance first. The reader is a CFO
 * who wants to know what the company has committed to; the lean legal team is
 * the second audience, not the first.
 *
 * Strings left empty are not yet written, not cut. Sections 3 and 5 to 11
 * carry headings only at this stage.
 */

import type { Claim } from "./claims";
import { claimById, claimAppliesTo } from "./claims";
import { BRAND, SUPPORT_EMAIL } from "@/lib/brandCopy";

/**
 * The brand this page is served as, used to scope the register check at the
 * bottom of the file.
 *
 * `/` dispatches on brand: the business brand gets this page and the legal
 * brand gets LegalLanding.tsx. So every claim named in a section here has to
 * be one the business brand may make.
 */
export const HOMEPAGE_BRAND = "business" as const;

export interface Stat {
  value: string;
  label: string;
}

export interface Card {
  /** Optional ordinal. Use only where the content is genuinely a sequence. */
  step?: string;
  title: string;
  body: string;
}

export interface Section {
  /** Stable id. The anchor target, and the key in SECTION_ORDER. */
  id: string;
  /** Small uppercase label above the headline. Empty where the section has none. */
  eyebrow: string;
  /** The headline. Source Serif 4, this page only. */
  headline: string;
  /** Supporting prose in reading order, one entry per paragraph. */
  body: string[];
  /** A single line given its own weight, used as a section's full stop. */
  closingLine?: string;
  /** Ids from ALLOWED_CLAIMS that this section's copy depends on. */
  claims?: string[];
}

// ── 1. Nav ────────────────────────────────────────────────────────────────────

export const NAV = {
  /**
   * The links are not here. They are brand.navLinks, because they name the
   * audiences a brand is sold to and the two brands are sold differently.
   */
  ctaLabel: "Book a conversation",
  ctaHref: "#cta",
  /** Kept as a quiet text link: /login is a live route rendering the Login page. */
  signInLabel: "Sign in",
  signInHref: "/login",
  /** Accessible names for the mobile disclosure, which has no visible label. */
  menuOpenLabel: "Open menu",
  menuCloseLabel: "Close menu",
};

// ── 2. Hero ───────────────────────────────────────────────────────────────────

export const HERO = {
  id: "hero",
  eyebrow: "For CFOs, and the lean legal teams who work with them",
  /**
   * There is deliberately no `headline` here.
   *
   * The h1 is the one line that has to say which product this is, and this
   * page serves two brands, so it comes from the serving brand's
   * `proposition` in shared/brand.ts. A headline sitting in this file was
   * dead for a while and still read as the source of truth, which is how the
   * business brand ended up shipping under the legal brand's proposition.
   * Edit the brand, not this.
   */
  subheadline:
    "Every supplier and customer contract through one door. Standard terms clear against your own positions. Anything outside policy goes to the right approver, with the reason recorded, so the business can see what it has committed to and what it gave away.",
  primaryCta: { label: "Book a conversation", href: "#cta" },
  secondaryCta: { label: "See how it works", href: "#how-it-works" },
  footnote:
    "Built for lean legal functions: up to five lawyers, sometimes a fractional general counsel, carrying the contract load for a whole business.",
  /**
   * The hero's alt text is not here. It describes a capture of the product,
   * and each brand now has its own, so it lives on the brand beside the image
   * it describes. This entry named "the Zane portfolio view" in a file both
   * brands read, which is the shape of the problem.
   *
   * The correction it carried is worth keeping: that screen shows red-flag
   * exposure, not contract value under management. Portfolio.tsx renders
   * valueAtRisk.RED and never reads totalValue.
   */
  claims: ["intake", "rag-verdict", "escalation-routing", "approval-decision", "portfolio-exposure"],
};

// ── 3. The problem ────────────────────────────────────────────────────────────

/**
 * Three scenes, not three arguments. Each one is something that has happened
 * to a finance function, told without naming Zane. The section describes the
 * status quo, so the scenes themselves need no claim; only the closing line
 * says what the product does, and that is what `claims` covers.
 */
export const PROBLEM: Section & { cards: Card[] } = {
  id: "problem",
  eyebrow: "",
  headline: "Every company keeps a ledger for money. Nobody keeps one for commitments.",
  body: [],
  cards: [
    {
      title: "The cap that doubled.",
      body: "A supplier contract arrives with liability capped at twice your policy. Someone says yes because the deal matters. You find out when something goes wrong, or when a buyer's lawyers ask in diligence, and nobody can say who approved it.",
    },
    {
      title: "The renewal nobody saw.",
      body: "A three-year agreement renews automatically because the notice window passed in someone's inbox. The first the board hears of it is the invoice.",
    },
    {
      title: "The answer that left with the person.",
      body: "The contract is in the system. Why you agreed to it is not. The reasoning was in a thread, or with a lawyer who has since moved on.",
    },
  ],
  closingLine: `Every tool records the document. ${BRAND} records the decision.`,
  claims: ["audit-trail", "approval-decision"],
};

// ── 4. How it works ───────────────────────────────────────────────────────────

export const HOW_IT_WORKS: Section & { steps: Card[]; note: string } = {
  id: "how-it-works",
  eyebrow: "",
  headline: "Every contract arrives the same way, and leaves with a name against it.",
  body: [],
  /** Four steps. A real sequence, so these are numbered. */
  steps: [
    {
      step: "01",
      title: "Arrive",
      body: `Contracts come in by email, upload, or from a watched folder. ${BRAND} reads them, removes personal data before anything reaches a model, and checks each clause against your own positions.`,
    },
    {
      step: "02",
      title: "Clear or route",
      body: "Standard terms are cleared with a plain-English summary. Anything outside policy, above a value threshold, or from a flagged counterparty goes to the named approver.",
    },
    {
      /**
       * "sees ... in one screen or one email" is about what reaches the
       * approver, which is true: buildApprovalRequestEmail() carries the
       * context and a link. It is not a claim that the decision can be made
       * by replying, which ALLOWED_CLAIMS.approval-decision explicitly rules
       * out. Keep the verbs on the seeing, not the deciding, in any rewrite.
       */
      step: "03",
      title: "Decide",
      body: "The approver sees what matters and why in one screen or one email. The decision and the reason behind it are written to the record.",
    },
    {
      step: "04",
      title: "Remember",
      body: "Every decision builds the company's own history: what was conceded, to whom, how often. The next negotiation starts from what you already know.",
    },
  ],
  /** Quiet line under the steps. Positioning, not a product claim. */
  note: `Review happens everywhere now. ${BRAND} is for what happens after it.`,
  claims: [
    "intake",
    "anonymisation",
    "rag-verdict",
    "escalation-routing",
    "approval-decision",
    "audit-trail",
    "negotiation-intelligence",
  ],
};

// ── 5. For finance ────────────────────────────────────────────────────────────

export const FOR_FINANCE: Section & { items: Card[]; visualAlt: string } = {
  id: "for-finance",
  eyebrow: "For the CFO and the board",
  /**
   * Money and authority in one line, which is the test every lead on this page
   * has to pass. "See what the business has committed to, in plain English"
   * named neither: a CFO can already see the contracts, and "committed to" is
   * the word a lawyer reaches for when a finance reader wants a figure and a
   * name. The pounds half rests on portfolio-total-value and
   * portfolio-exposure, the approval half on approval-decision and audit-trail.
   */
  headline: "What the business committed in pounds, and who approved it.",
  body: [
    `${BRAND} gives the people who own the risk a view of the whole contract estate, without reading a single clause.`,
    "In plain English, not clause names and colour codes.",
  ],
  items: [
    {
      /**
       * The total is real but it is not on the Portfolio page: routes.ts:3764
       * computes it and boardPack.ts:131 prints it, while Portfolio.tsx shows
       * red exposure only. See ALLOWED_CLAIMS.portfolio-total-value, which
       * carries that split as a limit.
       */
      title: "Exposure",
      body: "What the business is committed to in total, and where the exposure sits, by counterparty and by contract type.",
    },
    {
      title: "Concessions",
      body: "Where the company accepted terms below its own policy, with whom, how often, and who signed it off.",
    },
    {
      title: "Renewals",
      body: "Renewal dates, notice windows and dated obligations, so nothing rolls over unnoticed.",
    },
    {
      title: "Approvals",
      body: "What is waiting for approval, who it is sitting with, and the record of every decision made.",
    },
    {
      title: "The monthly report",
      body: "A monthly summary built from live data, ready to forward to the board.",
    },
  ],
  /**
   * Describes the monthly report export, which is what this slot shows.
   *
   * No figures. The 340,000 that used to appear here was genuinely derived
   * from the seed, but hardcoding a derived number in copy means the alt text
   * silently stops matching the image the next time the demo data is
   * refreshed. The screenshot carries the figures; this describes the shape.
   */
  visualAlt:
    `A ${BRAND} monthly legal report for Meridian Financial Technologies, showing red-flag exposure, the contracts reviewed this month, the renewals falling due next quarter, and the counterparties deviating from standard terms.`,
  claims: [
    "portfolio-exposure",
    "portfolio-total-value",
    "negotiation-intelligence",
    "timings",
    "escalation-routing",
    "approval-decision",
    "audit-trail",
    "monthly-report",
  ],
};

// ── 6. For legal ──────────────────────────────────────────────────────────────

/**
 * Lower on the page and shorter than it was.
 *
 * The business brand does not lead with legal, but a CFO asks about the
 * lawyers second, so the material is answered rather than cut. The id changed
 * with the heading because the nav and SECTION_ORDER key off it.
 */
export const FOR_LEGAL: Section & { cards: Card[]; visualAlt: string } = {
  id: "works-with-lawyers",
  eyebrow: "Works with your lawyers",
  headline: "The legal team sets the line. The business signs inside it.",
  body: [
    `${BRAND} checks each contract against the company's own playbook, not a generic standard, and remembers what was decided last time.`,
  ],
  cards: [
    {
      /**
       * This used to read "Preferred position, acceptable fallback and hard
       * line per clause, pre-filled from a market-standard baseline and
       * adjusted to how you actually work", and leaned on
       * ALLOWED_CLAIMS.playbook-baseline. It cannot: that entry is scoped
       * brand "legal", because it ends "and can be edited" and playbook
       * editing is the one thing the business package does not grant. A line
       * promising an editable playbook on the business homepage promises a
       * screen a business-package buyer cannot reach.
       *
       * Two further things the old wording got wrong even on the legal side.
       * "adjusted to how you actually work" reads as the system adjusting
       * itself, which playbook-baseline's limit forbids outright. And the
       * baseline is pre-filled, never generated.
       *
       * What survives is the half that rests on rag-verdict, which applies to
       * both brands: the comparison is against the company's own positions
       * rather than a generic standard.
       */
      title: "Playbook",
      body: "Your company's own positions per clause, not a generic market standard. Every review is read against them.",
    },
    {
      title: "Review as intake",
      body: "Red, Amber or Green per clause, the risk in plain English, and the wording to send back.",
    },
    {
      /** Use this wording, not the feature name the app uses internally. */
      title: "What this counterparty asked for last time",
      body: "Patterns computed from real decisions: who pushes on what, where you have conceded before, which renewals are exposed.",
    },
    {
      title: "Audit per contract",
      body: "Every recommendation, decision and approval on a contract in one timeline.",
    },
  ],
  /** Written against the actual capture, not the intention. */
  visualAlt:
    `A ${BRAND} contract review, showing the counterparty's known negotiating patterns, the escalation routed to Legal with its reason, and a clause flagged Red with the wording that triggered it.`,
  claims: [
    "rag-verdict",
    "negotiation-intelligence",
    "audit-trail",
  ],
};

// ── 7. Why now ────────────────────────────────────────────────────────────────

/**
 * Market position, not product. Only the last paragraph says what Zane does,
 * and it says it in terms of the audit trail and the approval record.
 */
export const WHY_NOW: Section = {
  id: "why-now",
  eyebrow: "",
  headline: "Anyone can read a contract. Only the record says what it cost you.",
  body: [
    "Contract review is now built into the tools companies already pay for. That is good. It also means more contracts get reviewed, more decisions get made, and none of those tools record who decided what, or why.",
    "Most legal software assumes a lawyer owns every exception. In lean businesses the exception is approved by a budget holder, a director, or a finance lead, and the reasoning lives in an email thread.",
    `${BRAND} sits where the decision is made. It does not compete with whoever read the contract. It records what the company did with it.`,
  ],
  claims: ["audit-trail", "approval-decision"],
};

// ── 5b. For operations ────────────────────────────────────────────────────────

/**
 * The audience the business brand gained when it lost "For legal" from the nav.
 *
 * Every line here maps to a claim that was already in the register and already
 * true: contracts arrive by three routes, dated obligations are tracked, and
 * signed contracts can be imported rather than retyped. Nothing new was built
 * or promised to fill the slot.
 */
export const FOR_OPERATIONS: Section = {
  id: "for-operations",
  eyebrow: "For operations",
  /**
   * The old lead, "Every contract through one door, and nothing falls off the
   * end", described the mechanism and named no money, authority or signature.
   * The intake half has not been lost: body[0] below still carries it, which
   * is where it belongs. The lead now names the invoice, which is how a
   * finance reader finds out about a renewal nobody decided on, and it echoes
   * the problem section deliberately.
   *
   * Careful about what it does NOT say. timings tracks dates; nothing in the
   * product stops a renewal or chases anyone, so "should be" is doing real
   * work here and must not become "is" or "always".
   */
  headline: "A renewal should be a decision someone made, not an invoice that arrived.",
  body: [
    `Contracts arrive by email, by upload, or from a folder ${BRAND} watches. However one turns up, it goes through the same review and lands in the same register.`,
    "Renewal dates, notice windows and dated obligations are tracked from the contracts you already hold, so a notice period passes because you decided to let it, not because nobody was looking.",
    "Contracts signed before any of this can be imported into the register rather than retyped, with their parties, term, value, renewal date and liability cap read off the document.",
  ],
  claims: ["intake", "timings", "legacy-import"],
};

// ── 8. Start ──────────────────────────────────────────────────────────────────

/**
 * The brief for this section asked for "extracts renewals and obligations, and
 * shows you where the company already sits against its own positions". Two
 * thirds of that is not true of Legacy Review and is not written here.
 *
 *   Obligations: nothing extracts them. legacyReview.ts pulls term, value,
 *   renewal, termination rights, liability cap, governing law, assignment and
 *   data protection. There is no obligations register in the schema.
 *
 *   Position comparison: legacyReview.ts:1-12 states the design outright, "NO
 *   full playbook comparison". The import writes no review_results and no
 *   extracted_clauses, so it cannot say where you sit against your playbook.
 *
 * What it does do is extract renewal dates and notice windows, and the legacy
 * report derives three risk flags from the extraction. That is what the copy
 * claims. See ALLOWED_CLAIMS.legacy-import.
 *
 * No timeframe is stated. Nothing measures how long an import takes:
 * legacyReview.ts has no timer, and the orchestrator's makeTiming() only
 * console.logs. See NOT_YET_CLAIMS.implementation-time.
 */
export const START: Section & { steps: Card[] } = {
  id: "start",
  eyebrow: "",
  headline: "Start with the contracts you have already signed.",
  body: [
    `Send ${BRAND} your executed contracts. It builds the register, extracts renewal dates and notice windows, and flags what is already exposed: liability left uncapped, a renewal window open now, governing law missing. No workflow change on day one.`,
  ],
  steps: [
    { step: "01", title: "Share your signed contracts", body: "" },
    /**
     * "Confirm your positions" read as a product step and leaned on
     * playbook-baseline, which is scoped brand "legal" for the editing it
     * ends on. Onboarding on this brand is a conversation, which
     * REQUEST_ACCESS below already says and which is not a product claim at
     * all, so the step now says where the positions get agreed rather than
     * implying a screen the business package does not include.
     */
    { step: "02", title: "Agree your positions in the onboarding conversation", body: "" },
    { step: "03", title: "Read your first report", body: "" },
  ],
  claims: ["legacy-import", "timings"],
};

// ── 9. Security ───────────────────────────────────────────────────────────────

/**
 * Four statements, each one provable. Three things the brief raised are
 * deliberately absent:
 *
 *   "immutable" audit trail. Not written, because nothing enforces it. There
 *   are no PocketBase API rules anywhere in the project, the shared client
 *   authenticates as superuser, `created` on audit_log is a plain writable
 *   date field rather than an autodate, and scripts/backfill-audit-timestamps
 *   .ts:213 updates existing rows. Append-only by convention is the honest
 *   description. ALLOWED_CLAIMS.audit-trail is correctly worded and does not
 *   use the word; keep it that way.
 *
 *   "Export it at any time." Not written, because no account-level export
 *   exists. The only exports are an audit-log CSV, a board pack and a monthly
 *   report, all narrow. A user cannot retrieve their own uploaded files.
 *   This is a product gap, not an oversight in the copy: the site is already
 *   honest without the line. Tracked as NOT_YET_CLAIMS.data-export, which is
 *   where the wording to avoid is recorded. Build the export, then promote
 *   that entry to ALLOWED_CLAIMS and write the sentence, in that order.
 *
 *   Hosting region, ISO or SOC certifications, and "never used to train
 *   models". Nothing in the codebase supports any of them. openrouter.ts
 *   sends no data-policy header and no provider routing preferences, and no
 *   region is pinned anywhere in config. See ALLOWED_CLAIMS.anonymisation,
 *   whose limit says exactly this.
 */
export const SECURITY: Section & { items: string[]; note: string; contactEmail: string } = {
  id: "security",
  eyebrow: "",
  headline: "What happens to a contract between you sending it and someone signing it.",
  body: [],
  items: [
    /**
     * The claim's own wording. This said "restored only inside your account",
     * which is a scoping promise ALLOWED_CLAIMS.anonymisation does not make:
     * what is true is that the reversal map is stored server-side and is not
     * returned to the browser, which the security page says in full.
     */
    "Our position on inputs: party names and personal data are removed before any text is sent to a model, and restored afterwards.",
    /**
     * Precisely true: the classifier returns chunk indices, never text, and
     * rawText is looked up locally (clauseClassifier.ts:317). extracted_clauses
     * is only ever created or deleted, never updated. The dash post-processing
     * in openrouter.ts:109 applies to model output alone, and textStyle.ts:10
     * forbids calling it on contract text.
     */
    "Our position on outputs: contract text is never rewritten by a model. Stored clause text is taken from your document, not from what a model returned.",
    "Every upload, review, decision, escalation and approval is written to an audit trail, viewable across the business and per contract.",
    `${BRAND} is not tied to a single model provider.`,
  ],
  note: "Full data-processing details on request.",
  /** Canonical public address: used on the Security page and every error path. */
  contactEmail: `${SUPPORT_EMAIL}`,
  claims: ["anonymisation", "source-text-integrity", "audit-trail", "model-routing"],
};

// ── 10. About ─────────────────────────────────────────────────────────────────

/**
 * Who is building this. House rule: "building Zane", never founder or CEO, and
 * the employer is never named. If the day job is mentioned at all it is
 * "in-house at a UK private healthcare group".
 */
export const ABOUT: Section = {
  id: "about",
  eyebrow: "",
  headline: "Built by someone who had to answer for what the business signed.",
  body: [
    `${BRAND} is being built by a UK commercial solicitor who has spent his career inside small legal teams carrying the contract load for an entire business: private equity backed and high-growth companies, and now a large UK private healthcare group. The problem ${BRAND} solves is the one he kept meeting: the decision was made, and nobody could later say by whom or why.`,
  ],
};

// ── 11. CTA ───────────────────────────────────────────────────────────────────

/**
 * The ask. One thing, asked once.
 *
 * Deliberately makes no product claim, so it needs no `claims` entry. The page
 * has already made its case by this point; repeating it here would be a fourth
 * summary rather than a close.
 *
 * No response time is promised. A submission writes to access_requests and
 * notifies nobody, because RESEND_API_KEY is unset, so a promise here would be
 * one the product cannot keep. The old page said "within 24 hours". It also
 * states no onboarding or time-to-value figure: see
 * NOT_YET_CLAIMS.implementation-time.
 */
export const CTA: Section & {
  ctaLabel: string;
  /** Split so the address is a real mailto rather than text that looks like one. */
  contact: { before: string; email: string; after: string };
  form: {
    fields: { name: string; email: string; company: string; role: string; prompt: string };
    placeholders: { name: string; email: string; company: string; prompt: string };
    rolePlaceholder: string;
    roleOptions: Array<{ value: string; label: string }>;
    /** Hidden from people. Anything in it is a bot. */
    honeypotLabel: string;
    submitLabel: string;
    submittingLabel: string;
    successHeading: string;
    errorPrefix: string;
    errorFallbackLabel: string;
  };
} = {
  id: "cta",
  eyebrow: "",
  headline: "Who signed off on your last contract?",
  body: [
    `${BRAND} is working with a small number of design customers before general release. If you want to know what your company has signed before someone else asks, let's talk.`,
  ],
  ctaLabel: "Request a conversation",
  contact: {
    before: "Or email",
    email: `${SUPPORT_EMAIL}`,
    after: "with a question first.",
  },
  form: {
    fields: {
      name: "Name",
      email: "Work email",
      company: "Company",
      role: "Role",
      prompt: "What prompted you to get in touch?",
    },
    placeholders: {
      name: "Jane Smith",
      email: "jane@company.com",
      company: "Acme Ltd",
      prompt: "Optional",
    },
    rolePlaceholder: "Select one",
    roleOptions: [
      { value: "FINANCE", label: "CFO or finance" },
      { value: "LEGAL", label: "General Counsel or legal" },
      { value: "OPERATIONS", label: "Operations" },
      { value: "OTHER", label: "Other" },
    ],
    honeypotLabel: "Website",
    submitLabel: "Request a conversation",
    submittingLabel: "Sending",
    /**
     * No response time. This said "within two working days", which contradicted
     * the note at the top of this section saying no response time is promised,
     * and nothing in the product measures or enforces one: a submission writes
     * to access_requests and notifies a person by email. Promising a window
     * that only a human diary can keep is the same mistake as the old "within
     * 24 hours". Re-add a figure only alongside something that actually holds
     * it.
     */
    successHeading: "Thanks. We have your details and will be in touch.",
    errorPrefix: "That did not send.",
    errorFallbackLabel: "Email us instead",
  },
};

// ── 12. Footer ────────────────────────────────────────────────────────────────

/**
 * Footer. Three columns, then a legal line.
 *
 * `social` is empty: no LinkedIn or other profile URL exists anywhere in the
 * repository or the environment, and inventing one would point people at a
 * page that is not ours. Add the real URL here and the column renders itself.
 */
export const FOOTER = {
  tagline: "The record of what your company signs, and why.",
  /**
   * In-page anchors. Same ids as SECTION_ORDER, and that is not decoration:
   * this pointed at "#for-legal" after FOR_LEGAL.id became
   * "works-with-lawyers" with the heading change, so the footer link scrolled
   * nowhere. Check against SECTION_ORDER when a section is renamed.
   */
  sectionLinks: [
    { href: "#how-it-works", label: "How it works" },
    { href: "#for-finance", label: "For finance" },
    { href: "#works-with-lawyers", label: "For legal" },
    { href: "#security", label: "Security" },
  ],
  /** Routed pages. */
  pageLinks: [
    { to: "/case-study", label: "Worked example" },
    { to: "/resources", label: "Resources" },
    { to: "/privacy", label: "Privacy" },
    { to: "/terms", label: "Terms" },
  ],
  contactLabel: "Contact",
  contactEmail: `${SUPPORT_EMAIL}`,
  social: [] as Array<{ href: string; label: string }>,
  /** The year is computed at render. Only the wording lives here. */
  legalSuffix: `${BRAND}. All rights reserved.`,
  note: "",
};

// ── Request access modal ──────────────────────────────────────────────────────

/**
 * The only lead capture on the site. Labels are populated because the form has
 * to be usable; the surrounding sales copy is still the CTA section's job.
 *
 * No time promise here. The old copy said "set you up within 24 hours", which
 * is the kind of figure NOT_YET_CLAIMS.implementation-time exists to stop.
 */
export const REQUEST_ACCESS = {
  heading: "Book a conversation",
  body: "Onboarding is done personally at this stage. Tell us what you deal with and we will come back to you.",
  fields: {
    name: "Name",
    email: "Work email",
    company: "Company",
    role: "Role",
    contracts: "What kind of contracts do you deal with?",
  },
  placeholders: {
    name: "Jane Smith",
    email: "jane@company.com",
    company: "Acme Ltd",
    role: "e.g. General Counsel, Head of Legal, Finance Director",
    contracts: "e.g. supplier MSAs, customer agreements, NDAs",
  },
  submitLabel: "Send",
  submittingLabel: "Sending",
  closeLabel: "Close",
  successHeading: "Thank you. We will be in touch.",
  errorFallback: `Something went wrong. Please try again, or email ${SUPPORT_EMAIL}.`,
};

// ── Page order ────────────────────────────────────────────────────────────────

/**
 * The page in order. Landing.tsx renders against this rather than fixing the
 * sequence in markup, so a reorder is a change to this list.
 */
export const SECTION_ORDER = [
  "hero",
  "problem",
  "how-it-works",
  "for-finance",
  "for-operations",
  "why-now",
  "start",
  "works-with-lawyers",
  "security",
  "about",
  "cta",
] as const;

export type SectionId = (typeof SECTION_ORDER)[number];

/** Every section keyed by id, so the page can map over SECTION_ORDER. */
export const SECTIONS: Record<string, Section> = {
  [PROBLEM.id]: PROBLEM,
  [HOW_IT_WORKS.id]: HOW_IT_WORKS,
  [FOR_FINANCE.id]: FOR_FINANCE,
  [FOR_OPERATIONS.id]: FOR_OPERATIONS,
  [FOR_LEGAL.id]: FOR_LEGAL,
  [WHY_NOW.id]: WHY_NOW,
  [START.id]: START,
  [SECURITY.id]: SECURITY,
  [ABOUT.id]: ABOUT,
  [CTA.id]: CTA,
};

/**
 * Every claim id referenced by the page, resolved. Throws at module load if a
 * section names a claim that is not in the register, so copy that outruns the
 * product fails fast rather than shipping.
 *
 * It also throws when a claim has been scoped away from this brand, which
 * ../homepageLegal has done since the brand field was added and this file had
 * not. That asymmetry was not harmless: this page named `playbook-baseline` in
 * two sections, an entry scoped brand "legal" because it ends "and can be
 * edited" and playbook editing is precisely what the business package does not
 * grant. The guard was one-sided, so the legal page could not borrow a
 * business claim while the business page quietly borrowed a legal one.
 */
export function referencedClaims(): Claim[] {
  const ids = new Set<string>(HERO.claims ?? []);
  for (const s of Object.values(SECTIONS)) for (const id of s.claims ?? []) ids.add(id);
  return Array.from(ids).map((id) => {
    const claim = claimById(id);
    if (!claimAppliesTo(claim, HOMEPAGE_BRAND)) {
      throw new Error(
        `Claim "${id}" is scoped to the ${claim.brand} brand and cannot be used on the ` +
          `${HOMEPAGE_BRAND} homepage. Reword the copy or rescope the claim.`,
      );
    }
    return claim;
  });
}
