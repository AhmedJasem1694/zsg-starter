/**
 * The claims the legal brand's homepage leans on.
 *
 * ── Why this file is a manifest and not the copy ────────────────────────────
 *
 * The business brand's homepage keeps all of its copy in ./homepage, and that
 * is the better arrangement. This page does not, because it is a restoration:
 * it is the homepage as it stood at the last commit before the finance-first
 * rebuild, brought back with its copy where it was. Lifting 660 lines of
 * inline strings into a content file at the same time as auditing every
 * sentence in them would have produced one diff in which a copy change and a
 * move were indistinguishable, and the audit is the point of the exercise.
 *
 * So what lives here is the register link: the ids this page's copy depends
 * on, asserted at module load, plus the record of what the audit changed. The
 * copy itself sits in ../pages/LegalLanding.tsx and should move here when
 * that page next gets structural work.
 *
 * ── The audit ──────────────────────────────────────────────────────────────
 *
 * Twenty-one sentences failed and were changed; see LEGAL_HOMEPAGE_AUDIT below
 * for each one, before and after, with the register entry that failed it. The
 * first fourteen had three themes between them, listed next. The seven added
 * on 31 December 2026 had a fourth, and it is the one worth reading first: a
 * reason is NOT captured on every decision everywhere in the product, only on
 * an approval, and three separate sentences said otherwise. One of those three
 * was written by this audit as a replacement for a forbidden time figure,
 * which is the clearest evidence here that checking a replacement against the
 * register is a separate act from checking the sentence it replaced.
 *
 *   1. Time and money figures. A sub-five-minute review, a twenty minute
 *      setup, two to four hours of manual review, £800 to £1,600 of outside
 *      counsel. NOT_YET_CLAIMS.implementation-time forbids the first two by
 *      name; the market figures had no entry in ALLOWED_CLAIMS at all, because
 *      nothing in the product measures either of them.
 *   2. What happens to contract text after it leaves. The page said contracts
 *      are "never used for model training of any kind", which
 *      NOT_YET_CLAIMS.provider-retention forbids outright.
 *   3. The system improving itself. "learns", "gets smarter about your company
 *      with every contract reviewed". ALLOWED_CLAIMS.playbook-baseline is
 *      explicit that nothing adjusts to your behaviour on its own.
 */

import type { Claim } from "./claims";
import { claimById, claimAppliesTo } from "./claims";

/** The brand this page is served as. Used to scope the register check below. */
export const LEGAL_HOMEPAGE_BRAND = "legal" as const;

/**
 * Ids from ALLOWED_CLAIMS that this page's copy depends on.
 *
 * Each one is load-bearing: remove the claim and a sentence on the page stops
 * being supportable. They are listed in the order the page makes them.
 */
export const LEGAL_HOMEPAGE_CLAIMS = [
  // Hero: a verdict per clause, in plain English, against your own positions.
  "rag-verdict",
  // Hero: the playbook is pre-filled from a baseline and can then be edited.
  "playbook-baseline",
  // The problem section: decisions recorded with the reason given.
  "audit-trail",
  "approval-decision",
  // The problem section, and the per-vendor card: counterparty history.
  "negotiation-intelligence",
  // The mechanism: upload, or send it to your own address.
  "intake",
  // The mechanism, and the FAQ on model training.
  "anonymisation",
  // Escalation: paper reaching the business before it reaches you.
  "escalation-routing",
  // The mechanism, and the email FAQ: a first draft asked for by email.
  "first-draft",
  // Portfolio risk card: exposure by counterparty and contract type.
  "portfolio-exposure",
  // Portfolio risk card: upcoming renewals and notice windows.
  "timings",
  // The ask: send back a contract you have already signed.
  "legacy-import",
] as const;

/**
 * Fails at module load on an unknown id, the same as ./homepage does.
 *
 * Also fails if a claim stops applying to this brand. That second check is the
 * one the brand field was added for: `portfolio-total-value` is scoped to the
 * business brand because the board pack is an executive route the legal
 * package does not include, and this page used to lean on it. Listing it here
 * would now throw rather than quietly ship a promise this brand cannot keep.
 */
export function referencedClaims(): Claim[] {
  return LEGAL_HOMEPAGE_CLAIMS.map((id) => {
    const claim = claimById(id);
    if (!claimAppliesTo(claim, LEGAL_HOMEPAGE_BRAND)) {
      throw new Error(
        `Claim "${id}" is scoped to the ${claim.brand} brand and cannot be used on the ` +
          `${LEGAL_HOMEPAGE_BRAND} homepage. Reword the copy or rescope the claim.`,
      );
    }
    return claim;
  });
}

export interface CopyChange {
  /** Where on the page, in the words someone reviewing it would use. */
  where: string;
  before: string;
  after: string;
  /** The register entry that failed it, and why. */
  why: string;
}

/**
 * Every sentence the audit changed, before and after.
 *
 * Kept in the repository rather than in a commit message because a commit
 * message is read once. The next person to reinstate one of these figures,
 * reasonably, because it reads well, should find the reason it went.
 *
 * Three further sentences were examined and deliberately left alone: the
 * "1 to 5 lawyers" line, which is positioning rather than a product claim; the
 * pricing section, which states no figure; and "Every recommendation Zane
 * makes requires a human decision before anything happens", which is true per
 * ALLOWED_CLAIMS.approval-decision.
 */
export const LEGAL_HOMEPAGE_AUDIT: CopyChange[] = [
  {
    where: "Hero headline, cycling word",
    before: '["remembers.", "learns.", "compounds.", "inherits."]',
    after: '["remembers.", "inherits.", "compounds."]',
    why:
      "ALLOWED_CLAIMS.playbook-baseline forbids writing that the system adjusts to your " +
      "behaviour on its own, and negotiation-intelligence forbids describing computed " +
      "patterns as predictions. \"learns.\" is that claim in one word. The remaining " +
      "three describe recorded decisions being read back, which is what happens.",
  },
  {
    where: "Hero, line under the CTA",
    before: "No implementation. No enterprise contract. Working in 20 minutes.",
    after:
      "No implementation project. No enterprise contract. Begin with the contracts you " +
      "have already signed.",
    why:
      "NOT_YET_CLAIMS.implementation-time forbids \"working in twenty minutes\" by name. " +
      "Replaced with that entry's own insteadSay.",
  },
  {
    where: "Hero, stat row, first two of three",
    before:
      '"Under five minutes" / "For a typical contract"; "From day one" / "Reviews use ' +
      'your own positions"',
    after:
      '"Red, Amber, Green" / "A verdict on every clause, with the reason in plain ' +
      'English"; "Your playbook" / "Pre-filled from a market standard baseline, then ' +
      'yours to edit"',
    why:
      "\"Under five minutes\" is a stated average review time, forbidden by name in " +
      "NOT_YET_CLAIMS.implementation-time; no review duration is recorded anywhere in " +
      "the schema or the orchestrator. \"From day one, reviews use your own positions\" " +
      "overstates ALLOWED_CLAIMS.playbook-baseline, where positions are pre-filled from " +
      "a market-standard baseline and can then be edited.",
  },
  {
    where: "The problem section, stat row, all three",
    before:
      '"2 to 4 hours" / "Manual review time per contract"; "£800 to £1,600" / "The same ' +
      'review at outside counsel rates"; "Under five minutes" / "For a typical contract ' +
      'with Zane"',
    after:
      '"Every decision" / "Recorded with the reason given, at the moment it was given"; ' +
      '"Every clause" / "Checked against your positions, not generic market standard"; ' +
      '"Every counterparty" / "What they pushed on, and what you accepted last time"',
    why:
      "All three failed. The Zane figure is a stated average review time " +
      "(NOT_YET_CLAIMS.implementation-time). The two market figures had no entry in " +
      "ALLOWED_CLAIMS at all: nothing in the product measures manual review time or " +
      "outside counsel rates, so they were unsourced rather than merely over-reaching. " +
      "Replaced with three facts the product does record, per audit-trail, rag-verdict " +
      "and negotiation-intelligence.",
  },
  {
    where: "FAQ, How do I get started?",
    before:
      "From there you can be set up and reviewing your first contract within about " +
      "twenty minutes.",
    after: "From there you begin with the contracts you have already signed.",
    why:
      "\"within about twenty minutes\" is the figure NOT_YET_CLAIMS.implementation-time " +
      "names explicitly. There is no onboarding timer.",
  },
  {
    where: "FAQ, Are my contracts used to train AI models?",
    before:
      "Never. Your contracts are anonymised before any AI model sees them and are never " +
      "used for model training of any kind. Your data stays yours.",
    after:
      "Party names and personal data are removed before any text is sent to a model, and " +
      "restored afterwards. That part is ours and it is real. What happens to the text " +
      "after it reaches the model provider is governed by that provider's terms, not by " +
      "us: we send no zero-retention header and no training opt-out, and the request is " +
      "brokered to one of several upstream providers. So we will not tell you your " +
      "contracts are never trained on. We will tell you what we remove before they leave.",
    why:
      "NOT_YET_CLAIMS.provider-retention forbids claiming the provider does not retain " +
      "or train on contract text, and ALLOWED_CLAIMS.anonymisation carries the same " +
      "limit. server/services/openrouter.ts sends only Content-Type and Authorization. " +
      "Rewritten to claim the anonymisation, which is true and is a real control, and to " +
      "state the gap rather than route around it.",
  },
  {
    where: "FAQ, What happens to my data if I cancel?",
    before:
      "Your data is yours. You can export everything before you cancel. We do not hold " +
      "your data hostage.",
    after:
      "Your contracts are yours and we will not hold them hostage. Being straight about " +
      "what exists today: there is no one-click account export yet. The audit trail " +
      "downloads as CSV, and the board pack and monthly report are produced as " +
      "documents, but none of those returns the source files. If you need everything " +
      "back, we do it by hand, and building a proper export is on the list.",
    why:
      "NOT_YET_CLAIMS.data-export forbids claiming a customer can export their data or " +
      "get their contracts back out: there is no account-level export route. That entry " +
      "also warns against answering this question with the audit CSV, which is why the " +
      "replacement names what the CSV does not cover.",
  },
  {
    where: "FAQ, How is Zane different from Claude for Legal or Harvey?",
    before:
      "Zane is built specifically for lean in-house teams and gets smarter about your " +
      "company with every contract reviewed.",
    after:
      "Zane is built for lean in-house teams, and every review is read against the " +
      "positions and decisions your team has already recorded.",
    why:
      "\"gets smarter about your company\" describes the system adjusting itself, which " +
      "ALLOWED_CLAIMS.playbook-baseline forbids: drift suggestions only propose, and " +
      "nothing writes back. The sentences about the competitors are about them, not " +
      "about Zane, and are unchanged.",
  },
  {
    where: "FAQ, Does Zane cover regulatory requirements?",
    before:
      "Zane surfaces relevant regulatory references where they matter for your sector, " +
      "for example healthcare or financial services, and keeps them out of the way for " +
      "straightforward commercial work.",
    after:
      "… the same, plus: They are a curated reference shown as review context, carrying " +
      "an explicit unverified status, and they are not legal advice. Zane does not " +
      "monitor the law or alert you when it changes.",
    why:
      "NOT_YET_CLAIMS.regulatory-monitoring requires the frameworks to be described as a " +
      "curated reference with an explicit unverified status and a not-legal-advice " +
      "disclaimer, and requires that monitoring is not implied. The original omitted all " +
      "three, and read as though the law were being watched.",
  },
  {
    where: "What compounds, card 03: Portfolio risk",
    before:
      "Across your whole contract estate, Zane shows your exposure, your open " +
      "escalations, and your upcoming renewals. The view a head of legal needs for the " +
      "board.",
    after:
      "Across your whole contract estate, Zane shows your exposure, your open " +
      "escalations and your upcoming renewals.",
    why:
      "The closing sentence points at the board pack, and " +
      "ALLOWED_CLAIMS.portfolio-total-value is scoped brand: business because the board " +
      "pack is an executive route the legal package does not include. The exposure, " +
      "escalation and renewal halves stand on portfolio-exposure, escalation-routing " +
      "and timings, so only the board sentence went.",
  },
  {
    where: "Request access form, role field placeholder",
    before: "e.g. GC, Head of Legal, Founder",
    after: "e.g. GC, Head of Legal, Commercial Director",
    why: "Founder-persona reference, which this brand excludes.",
  },
  {
    where: "The ask, closing line",
    before: "Most tools ask you to trust them first. Zane asks for twenty minutes and a contract.",
    after:
      "Most tools ask you to trust them first. Zane asks for one contract you have " +
      "already signed.",
    why:
      "The twenty-minute figure again, dressed as a sentence rather than a statistic. " +
      "NOT_YET_CLAIMS.implementation-time forbids it however it is phrased, and this one " +
      "survived the first pass precisely because it does not look like a number.",
  },
  {
    where: "The mechanism, step 3: Decide once. Zane remembers",
    before:
      "You make the call and Zane records it, with your reasoning attached. Every " +
      "decision sharpens the next review, and stays behind when people move on.",
    after:
      "You make the call and Zane records it, with your reasoning attached. The next " +
      "review of that clause, or that counterparty, is read against what you decided, " +
      "and it stays behind when people move on.",
    why:
      "\"Every decision sharpens the next review\" is the self-improvement claim a third " +
      "time, which ALLOWED_CLAIMS.playbook-baseline forbids. What actually happens is " +
      "that the next review is read against the stored decision, so that is what it now " +
      "says. Three separate sentences made this claim, which is worth noting: it is the " +
      "thing the page most wanted to say and least could.",
  },
  {
    where: "Request access form, error message",
    before: "Something went wrong. Please try again, or email ahmed@zanelegal.ai.",
    after: "Something went wrong. Please try again, or email {the brand's support address}.",
    why:
      "Not a claim: a hardcoded support address. Read from the resolved brand now, so it " +
      "cannot name the wrong mailbox if this page is ever served under another one.",
  },

  // ── Second pass, 31 December 2026 ─────────────────────────────────────────
  //
  // Seven more. Three of them are the same claim in three places again, and
  // this time it is NOT_YET_CLAIMS.mandatory-review-reasons rather than the
  // self-improvement one: that a reason is captured on every decision
  // everywhere. One of the three was introduced by the first audit as a
  // replacement, which is worth sitting with. A stat row reading "Every
  // decision / Recorded with the reason given, at the moment it was given"
  // was written to replace a forbidden time figure, read as a statement of
  // rigour, and is a forbidden claim of its own. Checking the replacement
  // against the register is apparently a separate act from checking the
  // original.
  {
    where: "Hero, subline",
    before:
      "Zane records the reasoning behind every decision you make, at the moment you make it. " +
      "Your next review starts from everything you have already decided.",
    after:
      "Zane records every decision your team makes. A reason is required on every approval and " +
      "can be recorded against any clause. Your next review starts from everything you have " +
      "already decided.",
    why:
      "NOT_YET_CLAIMS.mandatory-review-reasons forbids claiming a reason is captured on every " +
      "decision everywhere in the product. Its insteadSay is precise about the split and the " +
      "replacement follows it: on an approval the reason is required and server-enforced " +
      "(ALLOWED_CLAIMS.approval-decision, enforced at server/routes.ts:4342), on a clause " +
      "outcome in a review it is optional, so the most that can be said is that it can be " +
      "recorded. The audit-trail half, that the decision itself is recorded, is unchanged " +
      "because it is true.",
  },
  {
    where: "The cost, stat row, first of three",
    before: '"Every decision" / "Recorded with the reason given, at the moment it was given"',
    after: '"Every decision" / "Recorded, with the reason required on every approval"',
    why:
      "NOT_YET_CLAIMS.mandatory-review-reasons again, and this line was written by the first " +
      "audit as the replacement for a forbidden review-time figure. Compressing the claim into " +
      "a stat label is what hid it: the forbidden half is \"with the reason given\" applied to " +
      "every decision, and nothing about the shorter form made it more true. What is left " +
      "rests on ALLOWED_CLAIMS.audit-trail and approval-decision.",
  },
  {
    where: "What accumulates, body",
    before:
      "Every decision is recorded with the reasoning behind it, so a position you have given " +
      "away repeatedly surfaces before it quietly becomes your standard. When a contract " +
      "crosses the thresholds you set, the approval routes itself with the reason attached.",
    after:
      "Every decision is recorded, and on an approval a reason is required before it can be. " +
      "The concessions you have made repeatedly are counted from those records, so a position " +
      "does not quietly become your standard. When a contract crosses a threshold you set, it " +
      "routes to the named approver with the clause that triggered it.",
    why:
      "Three failures in two sentences. mandatory-review-reasons again, for the first clause. " +
      "ALLOWED_CLAIMS.negotiation-intelligence next: patterns are computed from stored " +
      "decision_events and read when someone opens the page, so \"surfaces\" gave the product " +
      "an initiative it has not got, and that entry's limit forbids describing the output as " +
      "prediction or advice. And \"the approval routes itself with the reason attached\" put a " +
      "human reason at routing time, where what actually travels is the clause and the trigger " +
      "that fired (ALLOWED_CLAIMS.escalation-routing, escalationTrigger).",
  },
  {
    where: "The difference, body",
    before:
      "Zane captures the decision and your reasoning at the moment you make it, from your own " +
      "contracts and your own playbook, and holds both against the counterparty who pushed. " +
      "That record belongs to your company, and it gets denser with every contract you sign.",
    after:
      "Zane records the decision, and the reason the approver had to give for it, against your " +
      "own positions and the counterparty who pushed. That record belongs to your company, and " +
      "there is more of it after every contract you sign.",
    why:
      "mandatory-review-reasons for the first half, named to the approval where the reason is " +
      "actually required. \"Gets denser\" went too, not because an append-only log does not " +
      "grow, but because \"denser\" reads as the record becoming more potent rather than " +
      "larger, which is one shade off the self-improvement claim " +
      "ALLOWED_CLAIMS.playbook-baseline forbids and which this page has now made four times.",
  },
  {
    where: "The mechanism, body under the section lead",
    before:
      "You never have to log in. Copy Zane on the email and it reviews the attachment against " +
      "your positions, replies in the thread, and files the result in your library. First " +
      "drafts of NDAs and routine agreements on request.",
    after:
      "Copy Zane on the email and it reviews the attachment against your positions, replies in " +
      "the thread, and files the result in your library. A first draft of an NDA, a services " +
      "agreement or a variation letter comes back the same way, with every business decision " +
      "left marked to confirm. An approval is the exception: the email carries a link, and the " +
      "decision is recorded in the app.",
    why:
      "\"You never have to log in\" is contradicted by ALLOWED_CLAIMS.approval-decision's own " +
      "limit, which says in terms that approvers cannot decide by replying: the email carries a " +
      "link and the decision happens in the app. An absolute the register already rules out is " +
      "worse than an overstatement, so the exception is now stated rather than omitted. " +
      "\"Routine agreements\" rested on nothing: drafting had no entry in ALLOWED_CLAIMS at " +
      "all. ALLOWED_CLAIMS.first-draft was added for it after reading " +
      "server/services/draftGenerator.ts, and its limit is why the four shapes are now named " +
      "and the TO CONFIRM placeholders mentioned.",
  },
  {
    where: "FAQ, What contract types does Zane support?",
    before:
      "Zane works for any contract type you configure it for, and remembers your decisions " +
      "across all of them.",
    after:
      "Whatever the document, the review runs against the same clause positions your team has " +
      "set, and your decisions on them are kept across all of them.",
    why:
      "\"Any contract type you configure it for\" is a configurability claim with no register " +
      "entry and no code behind it. The clause vocabulary is a fixed enum, CLAUSE_LABELS in " +
      "client/src/lib/types.ts:320, and a company configures positions within it rather than " +
      "adding to it. What survives rests on ALLOWED_CLAIMS.rag-verdict and audit-trail. The " +
      "list of document types in the first sentence is a statement about what people send, " +
      "not about a feature, and is unchanged.",
  },
  {
    where: "Request access modal, success heading and body",
    before:
      "\"Thanks. Ahmed will personally onboard you within 24 hours.\" / \"Zane onboarding is " +
      "currently done personally. Tell us a little about you and Ahmed will set you up within " +
      "24 hours.\"",
    after:
      "\"Thanks. We have your details and will be in touch.\" / \"Zane onboarding is done " +
      "personally at this stage. Tell us what you deal with and we will come back to you.\"",
    why:
      "The twenty-four hour promise, twice, in the one place on the page the first audit did " +
      "not read: inside the modal component rather than in the page body. " +
      "NOT_YET_CLAIMS.implementation-time forbids any time-to-value figure, and this one is " +
      "worse than the others it names, because nothing is holding it. A submission writes to " +
      "access_requests and notifies nobody: RESEND_API_KEY is unset and the sending domain is " +
      "unverified, so there is not even a mail to be late. ../homepage reached the same " +
      "wording from the other direction and its CTA copy is what these now match. The personal " +
      "name went with it: the security page says \"the person building Zane\", which is the " +
      "form this site uses.",
  },
];

// ── The copy pass ───────────────────────────────────────────────────────────

/**
 * Section leads rewritten on 29 December 2026 to name the moment the value
 * lands rather than the mechanism that delivers it.
 *
 * Kept separate from LEGAL_HOMEPAGE_AUDIT above, and the distinction matters.
 * That array records sentences that were **not supportable** and had to change.
 * These were all perfectly true; they just described how the product works at
 * a reader who wants to know when it helps. Filing the two together would
 * blur the only question the audit exists to answer, which is what this page
 * once claimed and could not back.
 *
 * Every line below still has to pass the register, so each carries the entry
 * it rests on. None of them states a figure, a duration or a comparison.
 */
export const LEGAL_HOMEPAGE_COPY_PASS: CopyChange[] = [
  {
    where: "The problem, section lead",
    before: "Every contract you sign carries decisions nobody wrote down.",
    after: "Legal shows up at the right moment, not the last minute.",
    why:
      "Rests on ALLOWED_CLAIMS.intake and escalation-routing: contracts arrive by " +
      "email, upload or a watched folder, and anything outside policy routes to a " +
      "named approver before execution. Worth being plain about the limit, since " +
      "the line is confident: the product cannot make anyone send a contract early. " +
      "It can be in the path they already use, which is what intake covers, and it " +
      "routes what it sees. It states no figure and promises no duration.",
  },
  {
    where: "What it costs, section lead",
    before: "You negotiate the same position twice.",
    after: "The second time they push, you already know what you gave them last time.",
    why:
      "ALLOWED_CLAIMS.negotiation-intelligence: repeated concessions and counterparty " +
      "behaviour are computed from stored decision_events. The before named the " +
      "problem; the after names the moment it stops being one. Careful not to say " +
      "the system warns you, which it does not: the record is there when you look.",
  },
  {
    where: "How Zane works, section lead",
    before: "From counterparty paper to a decision you keep.",
    after: "The answer comes back in the email thread you were already in.",
    why:
      "ALLOWED_CLAIMS.intake, plus the reply path in server/services/emailReview.ts. " +
      "Deliberately says nothing about how fast it comes back: a sentence like " +
      "\"before you have opened a tab\" would be a duration claim in disguise and " +
      "NOT_YET_CLAIMS.implementation-time forbids those. Channel, not speed.",
  },
  {
    where: "What accumulates, section lead",
    before: "Zane notices what you keep conceding.",
    after: "The day someone new picks up the account, your reasoning is already there.",
    why:
      "ALLOWED_CLAIMS.audit-trail and negotiation-intelligence. Also quietly fixes a " +
      "residue of the self-improvement claim: \"Zane notices\" gives the product an " +
      "agency it does not have, which is the thing playbook-baseline forbids. What " +
      "happens is that the record was written and is still there.",
  },
  {
    where: "The difference, section lead",
    before: "Other tools remember documents. Zane remembers why you decided.",
    after: "When someone asks why you agreed to this, the answer is already written down.",
    why:
      "ALLOWED_CLAIMS.audit-trail and approval-decision, where a reason is required " +
      "and server-enforced on an approval. Drops the competitor comparison, which " +
      "rested on nothing in the register, and keeps the only half that did.",
  },
  {
    where: "The ask, section lead",
    before:
      "The first contract shows you what Zane does. Every one after shows you why it " +
      "is different.",
    after:
      "The first contract you send back tells you something about the last one you " +
      "signed.",
    why:
      "ALLOWED_CLAIMS.legacy-import, newly added to LEGAL_HOMEPAGE_CLAIMS above: " +
      "already-signed contracts are imported and their term, value, renewal date, " +
      "notice period and liability cap extracted, with uncapped liability and an " +
      "open notice window flagged. Note the limit on that entry: extraction and " +
      "registration only, no playbook comparison, so the line says it tells you " +
      "something rather than that it reviews it.",
  },
];
