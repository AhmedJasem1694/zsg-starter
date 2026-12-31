/**
 * Product artefacts for the homepage.
 *
 * Every visual on the marketing page is a rendering of something the product
 * actually produces, not an illustration of it. The figures are the ones the
 * demo account really holds, so a reader who asks for the demo sees the same
 * numbers rather than a marketing approximation:
 *
 * The figures are not written here. They are computed from the demo seed in
 * shared/demoSeed.ts, which is the same data the seed script writes to the
 * database, so a reader who asks for the demo sees the same numbers. They used
 * to be typed into this file: correct on the day, and with no way of staying
 * correct through the next seed change.
 *
 * All five share one frame. No browser chrome, no tilt, no collage: the point
 * is the content, and a window dressing around it would read as a mock rather
 * than the thing itself.
 */

import type { ReactNode } from "react";
import {
  DEMO_APPROVAL_CONTRACT,
  DEMO_PATTERN,
  demoContract,
  demoPatternFor,
} from "../../../shared/demoSeed";
import { money } from "../../../shared/figures";
import { BRAND } from "@/lib/brandCopy";

/** The single frame every product visual sits in. */
export function ProductFrame({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line-light bg-white shadow-sm overflow-hidden transition-[border-color,box-shadow] duration-200 ease-out hover:border-slate-300 hover:shadow-lg">
      {label && (
        <div className="border-b border-line-light px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
          {label}
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * A single RAG-rated finding as it appears on a review. Red status, the risk in
 * plain English, and the wording to send back.
 */
export function ClauseFindingCard() {
  return (
    <ProductFrame label="Review, Nexus Solutions Statement of Work Q2">
      <div className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-ink">Limitation of Liability</div>
            <div className="text-xs text-slate-500 mt-0.5">Clause 11.2</div>
          </div>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-severity-red-tint text-severity-red border border-severity-red-tint-edge">
            Red
          </span>
        </div>

        <div className="rounded-lg bg-surface-page border border-line px-3.5 py-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1.5">Why it matters</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Liability is capped at 12 months of fees with data protection breach inside the cap rather
            than carved out. A single data incident on this work could exhaust the cap and leave you
            carrying the balance.
          </p>
        </div>

        <div className="rounded-lg bg-surface-page border border-line px-3.5 py-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1.5">Wording to send back</div>
          <p className="text-xs text-slate-600 leading-relaxed font-mono">
            "...provided that nothing in this clause shall limit either party's liability for breach of
            its data protection obligations or for infringement of intellectual property rights."
          </p>
        </div>
      </div>
    </ProductFrame>
  );
}

/**
 * The decision as it is recorded: what was chosen, and the reasoning attached to
 * it. This is the step the mechanism section claims and the one that compounds.
 */
export function DecisionRecordCard() {
  return (
    <ProductFrame label="Decision recorded">
      <div className="p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-severity-amber-surface text-severity-amber">
            Accepted below playbook
          </span>
          <span className="text-xs text-slate-400">Limitation of Liability</span>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1">Where it landed</div>
          <p className="text-xs text-slate-600">12 months of fees, data breach not carved out</p>
        </div>
        <div className="border-t border-line-light pt-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1">Reasoning, captured at the decision</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Accepted under protest on a lower value statement of work. Explicitly not a precedent for
            the Nexus master agreement.
          </p>
        </div>
      </div>
    </ProductFrame>
  );
}

/**
 * The pattern that only exists because the decisions above were recorded. The
 * figures are the demo account's real totals.
 */
export function PatternCard() {
  // Computed from the seed, never typed. See the note at the top of this file.
  const { concessions } = demoPatternFor(
    DEMO_PATTERN.counterparty,
    DEMO_PATTERN.clauseCategory,
  );
  return (
    <ProductFrame label="Negotiation intelligence">
      <div className="p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="text-sm font-semibold text-ink">Repeated acceptance below playbook</div>
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md bg-severity-amber-surface text-severity-amber">
            Action
          </span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          You have accepted {DEMO_PATTERN.clauseLabel} below your playbook position in{" "}
          {concessions.contracts} contracts. Each one was flagged before it was signed.
        </p>
        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <div className="rounded-lg bg-surface-page border border-line px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1">Frequency</div>
            <div className="text-xs text-slate-600 tabular">{concessions.contracts} contracts</div>
          </div>
          <div className="rounded-lg bg-surface-page border border-line px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1">Value affected</div>
            <div className="text-xs text-slate-600 tabular">{money(concessions.value)}</div>
          </div>
        </div>
        <div className="pt-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1">Counterparty</div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-sunken-cool text-body-ink-soft border border-line">
            {DEMO_PATTERN.counterparty}
          </span>
        </div>
      </div>
    </ProductFrame>
  );
}

/** The approval request as it arrives, matching the template the server sends. */
export function ApprovalEmailCard() {
  return (
    <ProductFrame label="Approval request, as it lands">
      <div className="px-5 py-4 border-b border-line-light">
        <div className="text-sm font-semibold text-ink leading-snug">
          Approval needed: Nexus Solutions, Statement of Work Q2
        </div>
        {/* The display name, not the mailbox. That is what a mail client shows
            on the line this card is imitating, so it is the more faithful
            picture as well as the one that does not put an operational
            address in the bundle for a scraper: the From address is kept out
            of PublicBrand for exactly that reason. */}
        <div className="text-xs text-slate-400 mt-1">{BRAND} to the CFO</div>
      </div>
      <div className="px-5 py-4 space-y-2.5">
        <p className="text-xs text-slate-600 leading-relaxed">
          A contract is waiting for your CFO approval before the team can proceed.
        </p>
        <dl className="text-xs text-slate-600 space-y-1">
          {[
            ["Contract", "Nexus Solutions, Statement of Work Q2"],
            ["Counterparty", "Nexus Solutions Ltd"],
            ["Value", money(demoContract(DEMO_APPROVAL_CONTRACT).value)],
            ["Reason", "data protection breach sits inside the liability cap"],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-24 shrink-0 text-slate-400">{k}</dt>
              <dd className={k === "Value" ? "tabular" : ""}>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="pt-1 text-xs font-medium text-accent-ink">Review and decide &rarr;</div>
      </div>
    </ProductFrame>
  );
}

/**
 * The contract going in by email and the review coming back. This is steps one
 * and two of the mechanism as they actually happen for someone who never opens
 * the app.
 */
export function ReviewEmailCard() {
  return (
    <ProductFrame label="Re: Acme MSA, for review">
      <div className="divide-y divide-line-light">
        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">You</span>
            <span className="text-xs text-slate-400">9:02</span>
          </div>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">
            Cc&rsquo;ing {BRAND.toLowerCase()}@. Can you take a look at the attached MSA before I reply?
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-line-light px-2 py-1 text-xs text-slate-500">
            Acme_MSA_v2.pdf
          </div>
        </div>
        <div className="px-5 py-4 bg-paper">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">{BRAND}</span>
            <span className="text-xs text-slate-400">9:04</span>
          </div>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">
            Reviewed against your positions: <span className="font-semibold text-ink">2 amber, 1 red</span>.
            Liability cap is below your 24 month floor and the indemnity is one sided. Suggested
            fallback language is in the full review. Filed to your library.
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink">
            View full review &rarr;
          </div>
        </div>
      </div>
    </ProductFrame>
  );
}
