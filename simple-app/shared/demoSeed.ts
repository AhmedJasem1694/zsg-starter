/**
 * The Meridian demo portfolio, as data.
 *
 * Moved out of scripts/seed-meridian-demo.ts so that it is importable. The
 * seed script calls main() at module scope, so importing that file to read its
 * contracts would run the seed, which is not what a figure on the marketing
 * page should do.
 *
 * It is here, in shared/, because two very different things need it: the seed
 * script writes it to the database, and shared/figures.ts computes the demo's
 * headline numbers from it. That second use is the point. Those numbers used
 * to be typed into the marketing components by hand, correct on the day they
 * were written and silently wrong after the next seed change.
 *
 * This is the demo's source of truth. Change a value here and the seed, the
 * product proof cards and their tests all move together.
 */

export type Decision = { cat: string; rag: "GREEN" | "AMBER" | "RED"; action: "accepted" | "modified" | "overridden"; final: string; reason: string; summary: string; reasonCategory?: string; reasonText?: string };
export type Contract = { counterparty: string; name: string; type: string; value: number; decisions: Decision[] };

export const CONTRACTS: Contract[] = [
  // Acme Technologies Ltd, generally agreeable, accepts our preferred liability cap.
  { counterparty: "Acme Technologies Ltd", name: "Acme Technologies, Master Services Agreement", type: "MSA", value: 180_000, decisions: [
    { cat: "LIABILITY_CAP", rag: "GREEN", action: "accepted", final: "24 months of fees, data protection and IP carved out", reason: "Counterparty accepted our preferred cap", summary: "Liability capped at 24 months of fees with data and IP carve-outs, matching our preferred position." },
    { cat: "INDEMNITY", rag: "GREEN", action: "accepted", final: "Counterparty IP and data protection indemnity, uncapped", reason: "Accepted our indemnity position", summary: "Counterparty gives uncapped IP and data protection indemnities." },
    { cat: "DATA_PRIVACY", rag: "GREEN", action: "accepted", final: "UK GDPR Article 28 DPA, UK data residency", reason: "DPA in line with playbook", summary: "Compliant Article 28 DPA with UK residency and 72-hour breach notice." },
  ] },
  { counterparty: "Acme Technologies Ltd", name: "Acme Technologies, Data Processing Agreement", type: "DPA", value: 0, decisions: [
    { cat: "LIABILITY_CAP", rag: "GREEN", action: "accepted", final: "24 months of fees, data breach uncapped", reason: "Accepted preferred cap", summary: "24 month cap with uncapped data breach liability." },
    { cat: "DATA_PRIVACY", rag: "GREEN", action: "accepted", final: "Sub-processors by prior consent, UK residency", reason: "Strong DPA terms", summary: "Sub-processors only by prior written consent, audit rights included." },
  ] },
  { counterparty: "Acme Technologies Ltd", name: "Acme Technologies, SaaS Order Form 2025", type: "SaaS_AGREEMENT", value: 95_000, decisions: [
    { cat: "LIABILITY_CAP", rag: "AMBER", action: "modified", final: "18 months of fees, carve-outs retained", reason: "Counterparty pushed to 18 months on a lower-value order", summary: "Cap negotiated to 18 months of fees on this order, carve-outs retained." },
    { cat: "INDEMNITY", rag: "AMBER", action: "modified", final: "Mutual indemnity, capped except IP and data", reason: "Moved to a mutual indemnity", summary: "Indemnity became mutual, capped except IP and data limbs." },
    { cat: "AUTO_RENEWAL", rag: "RED", action: "accepted", final: "Renews automatically for 12 months, 14 day notice window retained", reason: "Order form signed to hit the go-live date before the renewal terms were negotiated", summary: "Renews automatically for successive 12 month terms. Notice of non-renewal must be given in the 14 days before expiry, well inside our 90 day red line.", reasonCategory: "Commercial pressure", reasonText: "Go-live date drove the signature; the renewal window was accepted as drafted and needs reopening before the next term." },
  ] },

  // Nexus Solutions Ltd, consistently pushes back on liability, typical counter 12 months.
  { counterparty: "Nexus Solutions Ltd", name: "Nexus Solutions, Master Services Agreement", type: "MSA", value: 240_000, decisions: [
    { cat: "LIABILITY_CAP", rag: "AMBER", action: "accepted", final: "12 months of fees, carve-outs retained", reason: "Counterparty countered to a 12 month cap", summary: "Cap negotiated down to 12 months of fees, the counterparty's standard counter.", reasonCategory: "Strategic relationship", reasonText: "Multi-year strategic account; accepted their 12 month counter to keep the relationship moving." },
    { cat: "PAYMENT_TERMS", rag: "GREEN", action: "accepted", final: "30 days, CPI-capped increases", reason: "Accepted our payment terms", summary: "30 day terms with CPI-capped annual increases." },
  ] },
  { counterparty: "Nexus Solutions Ltd", name: "Nexus Solutions, Software Licence Agreement", type: "MSA", value: 130_000, decisions: [
    { cat: "LIABILITY_CAP", rag: "AMBER", action: "accepted", final: "12 months of fees, carve-outs retained", reason: "Counterparty countered to a 12 month cap again", summary: "Cap settled at 12 months of fees, consistent with their prior position." },
    { cat: "PAYMENT_TERMS", rag: "GREEN", action: "accepted", final: "30 days from valid invoice", reason: "Accepted payment terms", summary: "30 day payment terms accepted." },
  ] },
  { counterparty: "Nexus Solutions Ltd", name: "Nexus Solutions, Statement of Work Q1 2025", type: "MSA", value: 70_000, decisions: [
    { cat: "LIABILITY_CAP", rag: "RED", action: "accepted", final: "12 months of fees, data breach NOT carved out (escalated to GC)", reason: "Counterparty refused to carve out data breach; escalated and accepted under protest for this low-value SOW", summary: "Counterparty refused the data breach carve-out, breaching a red line. Escalated to GC.", reasonCategory: "One off exception", reasonText: "Low-value SOW; accepted the data breach exposure under protest this once, not a precedent for Nexus." },
    { cat: "INDEMNITY", rag: "AMBER", action: "modified", final: "Mutual indemnity with caps", reason: "Negotiated to mutual", summary: "Indemnity negotiated to mutual with caps." },
  ] },

  // DataFlow Technologies, mixed, negotiates IP and payment terms.
  { counterparty: "DataFlow Technologies", name: "DataFlow Technologies, Reseller Agreement", type: "MSA", value: 150_000, decisions: [
    { cat: "IP_OWNERSHIP", rag: "AMBER", action: "modified", final: "Perpetual licence to deliverables rather than assignment", reason: "Counterparty would license, not assign", summary: "Bespoke deliverables licensed perpetually rather than assigned." },
    { cat: "CONFIDENTIALITY", rag: "GREEN", action: "accepted", final: "Mutual, 5 year survival", reason: "Accepted confidentiality terms", summary: "Mutual confidentiality surviving 5 years." },
  ] },
  { counterparty: "DataFlow Technologies", name: "DataFlow Technologies, API Integration Agreement", type: "SaaS_AGREEMENT", value: 60_000, decisions: [
    { cat: "IP_OWNERSHIP", rag: "GREEN", action: "accepted", final: "Assignment of bespoke deliverables on payment", reason: "Accepted assignment", summary: "Counterparty assigned bespoke deliverables on payment." },
    { cat: "CONFIDENTIALITY", rag: "GREEN", action: "accepted", final: "Mutual, 5 year survival", reason: "Accepted confidentiality terms", summary: "Mutual confidentiality surviving 5 years." },
    { cat: "AUTO_RENEWAL", rag: "RED", action: "accepted", final: "Renews automatically for 12 months, no notice window and no uplift cap", reason: "Renewal terms not challenged at signature", summary: "Renews automatically for successive 12 month terms with no notice window at all, and the fee uplift on renewal is uncapped.", reasonCategory: "Missed at review", reasonText: "The renewal clause was not raised during the review; it breaches both limbs of the auto-renewal red line." },
  ] },
];

// ── The 35-contract portfolio ───────────────────────────────────────────────
//
// The larger of the two seeds, and the one the marketing figures describe.
// Its own arithmetic assertions live in scripts/seed-demo-portfolio.ts and
// still run there: total 4,200,000 across 35 contracts.

export type PortfolioRag = "GREEN" | "AMBER" | "RED";
export type PortfolioAction = "accepted" | "modified" | "overridden";

export interface PortfolioDecision {
  cat: string;
  rag: PortfolioRag;
  action: PortfolioAction;
  summary: string;      // plain English, shown on the review card
  final: string;        // where it landed
  reason: string;       // why it landed there
  reasonCategory?: string;
  reasonText?: string;
}

export interface PortfolioContract {
  cp: string;
  name: string;
  type: string;
  value: number;
  daysAgo: number;
  decisions: Decision[];
}

// ── Shared clause outcomes, so the file stays readable ────────────────────────

const capAccepted = (months: string, note: string, cat?: string, text?: string): PortfolioDecision => ({
  cat: "LIABILITY_CAP", rag: "AMBER", action: "accepted",
  summary: `Aggregate liability capped at ${months} of fees. Below our preferred 24 month position, carve-outs retained.`,
  final: `${months} of fees, data protection and IP carved out`,
  reason: note, reasonCategory: cat, reasonText: text,
});
const capGreen: PortfolioDecision = {
  cat: "LIABILITY_CAP", rag: "GREEN", action: "accepted",
  summary: "Liability capped at 24 months of fees with data protection and IP carved out, matching our preferred position.",
  final: "24 months of fees, carve-outs retained", reason: "Counterparty accepted our preferred cap",
};
const green = (cat: string, summary: string, final: string): PortfolioDecision => ({
  cat, rag: "GREEN", action: "accepted", summary, final, reason: "Accepted our position",
});
const amberModified = (cat: string, summary: string, final: string, reason: string): PortfolioDecision => ({
  cat, rag: "AMBER", action: "modified", summary, final, reason,
});

// ── The portfolio ─────────────────────────────────────────────────────────────
// Types: 12 MSA, 8 SaaS, 5 DPA, 4 supplier, 3 SOW, 3 NDA.

export const PORTFOLIO_CONTRACTS: PortfolioContract[] = [
  // ── Nexus Solutions Ltd, 6 contracts. The difficult counterparty: pushes
  // back on liability every time and we settle below playbook on four of them.
  { cp: "Nexus Solutions Ltd", name: "Nexus Solutions, Master Services Agreement", type: "MSA", value: 640_000, daysAgo: 86, decisions: [
    capAccepted("12 months", "Counterparty refused to move above 12 months across three rounds", "Strategic relationship", "Largest account in the portfolio. Accepted their standard 12 month counter to keep the renewal on track."),
    green("PAYMENT_TERMS", "Payment within 30 days of a valid invoice, annual uplift capped at CPI.", "30 days, CPI-capped uplift"),
  ] },
  { cp: "Nexus Solutions Ltd", name: "Nexus Solutions, Platform Licence", type: "MSA", value: 185_000, daysAgo: 71, decisions: [
    capAccepted("12 months", "Same 12 month counter as the master agreement", "Precedent", "Held to the position they set on the MSA rather than reopening it."),
    amberModified("INDEMNITY", "Indemnity negotiated to mutual, capped except the IP and data protection limbs.", "Mutual indemnity, IP and data uncapped", "Counterparty required mutuality"),
  ] },
  { cp: "Nexus Solutions Ltd", name: "Nexus Solutions, Managed Services Agreement", type: "MSA", value: 142_000, daysAgo: 58, decisions: [
    capAccepted("12 months", "Third contract settling at their 12 month cap", "Precedent", "Consistent with the two prior agreements. Worth reopening at the next renewal rather than per contract."),
    green("CONFIDENTIALITY", "Mutual confidentiality surviving five years from disclosure.", "Mutual, 5 year survival"),
  ] },
  // The one Nexus contract that breaks a red line. Counts toward value at risk.
  { cp: "Nexus Solutions Ltd", name: "Nexus Solutions, Statement of Work Q2", type: "SOW", value: 95_000, daysAgo: 34, decisions: [
    { cat: "LIABILITY_CAP", rag: "RED", action: "accepted",
      summary: "Liability capped at 12 months of fees with data protection breach inside the cap rather than carved out. A single data incident on this work could exhaust the cap and leave Meridian carrying the balance.",
      final: "12 months of fees, data breach NOT carved out",
      reason: "Counterparty refused the data breach carve-out and the delivery date could not move",
      reasonCategory: "One off exception",
      reasonText: "Accepted under protest on a lower value SOW. Explicitly not a precedent for the Nexus master agreement." },
  ] },
  { cp: "Nexus Solutions Ltd", name: "Nexus Solutions, Support Renewal 2026", type: "MSA", value: 78_000, daysAgo: 22, decisions: [
    amberModified("LIABILITY_CAP", "Cap negotiated to 18 months of fees on renewal, an improvement on the 12 months they held elsewhere.", "18 months of fees", "Moved them off 12 months for the first time"),
    green("WARRANTIES", "Services warranted to conform to the documented specification.", "Conformance warranty given"),
  ] },
  { cp: "Nexus Solutions Ltd", name: "Nexus Solutions, Data Processing Agreement", type: "DPA", value: 22_000, daysAgo: 15, decisions: [
    green("DATA_PRIVACY", "UK GDPR Article 28 terms with UK data residency and 72 hour breach notification.", "Article 28 DPA, UK residency"),
    amberModified("LIABILITY_CAP", "Cap follows the master agreement rather than standing alone.", "Follows MSA cap", "Aligned to the master agreement"),
  ] },

  // ── DataFlow Technologies, 5 contracts. Reasonable, settles within 2 rounds.
  { cp: "DataFlow Technologies", name: "DataFlow Technologies, Reseller Agreement", type: "MSA", value: 450_000, daysAgo: 79, decisions: [
    amberModified("IP_OWNERSHIP", "Bespoke deliverables licensed perpetually rather than assigned outright.", "Perpetual licence to deliverables", "Counterparty would license but not assign"),
    green("CONFIDENTIALITY", "Mutual confidentiality surviving five years.", "Mutual, 5 year survival"),
  ] },
  { cp: "DataFlow Technologies", name: "DataFlow Technologies, API Integration Agreement", type: "SaaS_AGREEMENT", value: 115_000, daysAgo: 64, decisions: [
    green("IP_OWNERSHIP", "Bespoke deliverables assigned to Meridian on payment.", "Assignment on payment"),
    green("PAYMENT_TERMS", "30 days from a valid invoice.", "30 days"),
  ] },
  { cp: "DataFlow Technologies", name: "DataFlow Technologies, Analytics Subscription", type: "SaaS_AGREEMENT", value: 88_000, daysAgo: 45, decisions: [
    capGreen,
    green("DATA_PRIVACY", "Article 28 terms, sub-processors only on prior written consent.", "DPA with consent-based sub-processing"),
  ] },
  { cp: "DataFlow Technologies", name: "DataFlow Technologies, Data Processing Agreement", type: "DPA", value: 18_000, daysAgo: 30, decisions: [
    green("DATA_PRIVACY", "Article 28 terms with audit rights and UK residency.", "Article 28 DPA, audit rights"),
  ] },
  { cp: "DataFlow Technologies", name: "DataFlow Technologies, Professional Services SOW", type: "SOW", value: 64_000, daysAgo: 11, decisions: [
    amberModified("PAYMENT_TERMS", "Payment moved to 45 days on this statement of work only.", "45 days, this SOW only", "Counterparty sought longer terms on services work"),
  ] },

  // ── Acme Technologies Ltd, 4 contracts. Accepts quickly.
  { cp: "Acme Technologies Ltd", name: "Acme Technologies, Master Services Agreement", type: "MSA", value: 210_000, daysAgo: 83, decisions: [
    capGreen,
    green("INDEMNITY", "Counterparty gives uncapped IP and data protection indemnities.", "Uncapped IP and data indemnity"),
  ] },
  { cp: "Acme Technologies Ltd", name: "Acme Technologies, SaaS Order Form 2026", type: "SaaS_AGREEMENT", value: 96_000, daysAgo: 52, decisions: [
    capGreen,
    green("DATA_PRIVACY", "Article 28 DPA with UK residency.", "Article 28 DPA, UK residency"),
  ] },
  { cp: "Acme Technologies Ltd", name: "Acme Technologies, Data Processing Agreement", type: "DPA", value: 15_000, daysAgo: 39, decisions: [
    green("DATA_PRIVACY", "Sub-processors on prior written consent, audit rights included.", "Consent-based sub-processing"),
  ] },
  { cp: "Acme Technologies Ltd", name: "Acme Technologies, Support Agreement", type: "MSA", value: 54_000, daysAgo: 18, decisions: [
    green("WARRANTIES", "Support levels warranted with service credits for sustained failure.", "Service credits on SLA breach"),
    green("PAYMENT_TERMS", "30 days from a valid invoice.", "30 days"),
  ] },

  // ── Halcyon Systems, 3 contracts. Every one renews automatically inside our
  // notice red line. Two carry RED and count toward value at risk.
  { cp: "Halcyon Systems", name: "Halcyon Systems, Platform Subscription", type: "SaaS_AGREEMENT", value: 120_000, daysAgo: 67, decisions: [
    { cat: "AUTO_RENEWAL", rag: "RED", action: "accepted",
      summary: "Renews automatically for successive 12 month terms with a 14 day notice window. This contract has already renewed once without commercial review, so a further 12 months is committed.",
      final: "Renewed for 12 months, 14 day notice window retained",
      reason: "Renewal window passed before the contract was reviewed",
      reasonCategory: "Missed at review",
      reasonText: "The renewal date was not diarised. The next window closes before the end of the current term and needs an owner." },
  ] },
  { cp: "Halcyon Systems", name: "Halcyon Systems, Analytics Module", type: "SaaS_AGREEMENT", value: 68_000, daysAgo: 41, decisions: [
    { cat: "AUTO_RENEWAL", rag: "RED", action: "accepted",
      summary: "Renews automatically for successive 12 month terms with no notice window at all, and the fee uplift on renewal is uncapped. There is no contractual route to exit before the next term begins.",
      final: "Renews automatically, no notice window and no uplift cap",
      reason: "Renewal terms were not challenged at signature",
      reasonCategory: "Missed at review",
      reasonText: "Breaches both limbs of the auto-renewal red line. Reopen at the next negotiation or budget for the uplift." },
  ] },
  { cp: "Halcyon Systems", name: "Halcyon Systems, Integration Services", type: "MSA", value: 43_000, daysAgo: 26, decisions: [
    amberModified("AUTO_RENEWAL", "Renews automatically with a 25 day notice window, inside our 90 day preferred position but at least workable.", "25 day notice window", "Counterparty would not extend the notice period"),
    green("PAYMENT_TERMS", "30 days from a valid invoice.", "30 days"),
  ] },

  // ── One-off counterparties, 17 contracts.
  // Brightwater carries the fourth and final RED.
  { cp: "Brightwater Utilities", name: "Brightwater Utilities, Data Processing Agreement", type: "DPA", value: 57_000, daysAgo: 73, decisions: [
    { cat: "DATA_PRIVACY", rag: "RED", action: "accepted",
      summary: "Personal data is processed with no Article 28 data processing agreement in place and sub-processors may be appointed without notice. Meridian carries the regulatory exposure for a processor it cannot see.",
      final: "No DPA, sub-processors appointed without notice",
      reason: "Signed by the business before legal review",
      reasonCategory: "Reached legal late",
      reasonText: "Paper was executed before it reached the team. A compliant DPA needs to be papered as a variation." },
  ] },
  { cp: "Kingsbridge Logistics", name: "Kingsbridge Logistics, Master Services Agreement", type: "MSA", value: 240_000, daysAgo: 88, decisions: [
    capGreen, green("PAYMENT_TERMS", "30 days from a valid invoice.", "30 days"),
  ] },
  { cp: "Orrell Financial", name: "Orrell Financial, SaaS Subscription", type: "SaaS_AGREEMENT", value: 132_000, daysAgo: 76, decisions: [
    capGreen, green("DATA_PRIVACY", "Article 28 DPA with UK residency.", "Article 28 DPA"),
  ] },
  { cp: "Thornbury Media", name: "Thornbury Media, Master Services Agreement", type: "MSA", value: 124_000, daysAgo: 69, decisions: [
    amberModified("INDEMNITY", "Indemnity mutual and capped except the IP limb.", "Mutual, IP uncapped", "Counterparty required mutuality"),
  ] },
  { cp: "Calder Health", name: "Calder Health, Data Processing Agreement", type: "DPA", value: 31_000, daysAgo: 62, decisions: [
    green("DATA_PRIVACY", "Article 28 terms with special category data safeguards.", "Article 28 DPA, special category safeguards"),
  ] },
  { cp: "Ridgeway Manufacturing", name: "Ridgeway Manufacturing, Supplier Agreement", type: "SUPPLIER_AGREEMENT", value: 119_000, daysAgo: 56, decisions: [
    green("WARRANTIES", "Goods warranted to specification for 24 months.", "24 month warranty"),
    green("GOVERNING_LAW", "England and Wales with exclusive jurisdiction of the English courts.", "England and Wales"),
  ] },
  { cp: "Pentland Insurance", name: "Pentland Insurance, Master Services Agreement", type: "MSA", value: 195_000, daysAgo: 50, decisions: [
    capGreen, green("INSURANCE", "Professional indemnity and cyber cover of 5 million each, evidenced annually.", "PI and cyber at 5 million"),
  ] },
  { cp: "Aldgate Consulting", name: "Aldgate Consulting, Statement of Work", type: "SOW", value: 72_000, daysAgo: 47, decisions: [
    green("IP_OWNERSHIP", "Deliverables assigned to Meridian on payment.", "Assignment on payment"),
  ] },
  { cp: "Wexford Retail", name: "Wexford Retail, SaaS Subscription", type: "SaaS_AGREEMENT", value: 94_000, daysAgo: 43, decisions: [
    capGreen, green("PAYMENT_TERMS", "30 days from a valid invoice.", "30 days"),
  ] },
  { cp: "Marlow Engineering", name: "Marlow Engineering, Supplier Agreement", type: "SUPPLIER_AGREEMENT", value: 108_000, daysAgo: 37, decisions: [
    amberModified("PAYMENT_TERMS", "Payment at 45 days rather than our preferred 30.", "45 days", "Counterparty standard terms"),
  ] },
  { cp: "Sable Payments", name: "Sable Payments, Master Services Agreement", type: "MSA", value: 210_000, daysAgo: 32, decisions: [
    capGreen, green("DATA_PRIVACY", "Article 28 DPA with UK residency and audit rights.", "Article 28 DPA"),
  ] },
  { cp: "Ferrier Group", name: "Ferrier Group, Non-Disclosure Agreement", type: "NDA", value: 16_000, daysAgo: 29, decisions: [
    green("CONFIDENTIALITY", "Mutual confidentiality surviving three years.", "Mutual, 3 year survival"),
  ] },
  { cp: "Lyndon Partners", name: "Lyndon Partners, Non-Disclosure Agreement", type: "NDA", value: 15_000, daysAgo: 24, decisions: [
    green("CONFIDENTIALITY", "Mutual confidentiality surviving three years.", "Mutual, 3 year survival"),
  ] },
  { cp: "Hartley Foods", name: "Hartley Foods, Supplier Agreement", type: "SUPPLIER_AGREEMENT", value: 86_000, daysAgo: 20, decisions: [
    green("WARRANTIES", "Goods warranted to specification with a right to reject.", "Right to reject retained"),
  ] },
  { cp: "Ashcombe Digital", name: "Ashcombe Digital, SaaS Subscription", type: "SaaS_AGREEMENT", value: 77_000, daysAgo: 13, decisions: [
    capGreen, green("AUTO_RENEWAL", "No automatic renewal. Any extension is agreed in writing before the term ends.", "No auto-renewal"),
  ] },
  { cp: "Verity Labs", name: "Verity Labs, Non-Disclosure Agreement", type: "NDA", value: 19_000, daysAgo: 1, decisions: [
    green("CONFIDENTIALITY", "Mutual confidentiality surviving three years.", "Mutual, 3 year survival"),
  ] },
  { cp: "Northgate Property", name: "Northgate Property, Supplier Agreement", type: "SUPPLIER_AGREEMENT", value: 102_000, daysAgo: 0, decisions: [
    green("GOVERNING_LAW", "England and Wales with exclusive jurisdiction of the English courts.", "England and Wales"),
    green("PAYMENT_TERMS", "30 days from a valid invoice.", "30 days"),
  ] },
];

// ── Figures derived from the data above ─────────────────────────────────────

import { computeFigures, type FigureRow, type Figures } from "./figures.js";

/**
 * The seed as figure rows: one per contract, one clause entry per decision.
 *
 * Computed from PORTFOLIO_CONTRACTS, not from the Meridian set. The two seeds
 * both write to the demo company and the portfolio one is the larger and the
 * one the marketing figures have always described: its own comment says the
 * difficult counterparty is settled below playbook "on four of them", which is
 * the four the pattern card reports.
 */
function rows(contracts: PortfolioContract[]): FigureRow[] {
  return contracts.map((c) => ({
    id: c.name,
    value: c.value,
    clauses: c.decisions.map((d) => ({ rag: d.rag, accepted: d.action === "accepted" })),
  }));
}

/** Both headline figures for the whole demo portfolio. */
export function demoFigures(): Figures {
  return computeFigures(rows(PORTFOLIO_CONTRACTS));
}

/**
 * The same, narrowed to one counterparty and one clause category.
 *
 * This is what the Negotiation Intelligence card on the homepage shows: the
 * pattern that only exists because the individual decisions were recorded. It
 * had the contract count and the value typed into the component, which was
 * accurate when written and had no way of staying that way.
 */
export function demoPatternFor(counterparty: string, clauseCategory: string): Figures {
  const matching = PORTFOLIO_CONTRACTS.filter((c) => c.cp === counterparty).map((c) => ({
    ...c,
    decisions: c.decisions.filter((d) => d.cat === clauseCategory),
  }));
  return computeFigures(rows(matching));
}

/**
 * The counterparty and clause the homepage pattern card is about.
 *
 * Named here rather than in the component so the card, its prose and its test
 * all read the same strings.
 */
export const DEMO_PATTERN = {
  counterparty: "Nexus Solutions Ltd",
  clauseCategory: "LIABILITY_CAP",
  clauseLabel: "Limitation of Liability",
} as const;

/**
 * One contract from the seed, by name.
 *
 * For the marketing cards that quote a single contract's value. Throws rather
 * than returning undefined: a card naming a contract the seed does not have is
 * a card showing an invented figure, and that should stop a build rather than
 * render a blank.
 */
export function demoContract(name: string): PortfolioContract {
  const found = PORTFOLIO_CONTRACTS.find((c) => c.name === name);
  if (!found) {
    throw new Error(
      `No contract named "${name}" in the demo seed. The marketing cards quote ` +
        `real seeded contracts; rename the card or add the contract.`,
    );
  }
  return found;
}

/** The contract the approval-request card is about. */
export const DEMO_APPROVAL_CONTRACT = "Nexus Solutions, Statement of Work Q2";
