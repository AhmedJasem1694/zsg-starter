/**
 * Clause wording for the demo contracts.
 *
 * The split view reads the document pane from `extracted_clauses.rawText`
 * whenever the original file is no longer on disk, which is always true of
 * seeded data: the seed creates database rows, not uploads. Without these the
 * pane renders "No document text is available for this contract", which is
 * the single worst thing a demo of a contract review product can say.
 *
 * ── Why the text is generated and not written out ──────────────────────────
 *
 * Each clause has to agree with the decision recorded against it. A contract
 * whose liability clause reads "24 months of fees" sitting beside a recorded
 * decision that says the cap landed at 12 is worse than no text at all: the
 * reviewer is looking at the one screen whose entire purpose is to show the
 * clause and the position side by side. So the wording is built from the
 * decision's own `final` position, and the two cannot disagree.
 *
 * ── These are not real contracts ───────────────────────────────────────────
 *
 * They are plausible drafting for a demo: the shape and register of a
 * commercial agreement, with the terms the seed says were agreed. Nothing here
 * is advice, and nothing is copied from a real agreement.
 */

import type { PortfolioContract, PortfolioDecision } from "./demoSeed.js";

/** Builds one clause's body from the position the decision landed on. */
type Draft = (d: PortfolioDecision, counterparty: string) => string;

/**
 * House style applies here too: no em dashes, British spelling. Contract
 * drafting is comma-and-semicolon heavy anyway, so the constraint costs
 * nothing and keeps one rule across the repository.
 */
const DRAFTS: Record<string, Draft> = {
  LIABILITY_CAP: (d, cp) =>
    `Each party's total aggregate liability arising out of or in connection with this Agreement, ` +
    `whether in contract, tort (including negligence), breach of statutory duty or otherwise, ` +
    `shall be limited to ${d.final.replace(/,.*$/, "")} paid or payable by the Customer in the ` +
    `twelve months preceding the first event giving rise to the claim. ` +
    `Nothing in this clause shall limit either party's liability for death or personal injury ` +
    `caused by negligence, for fraud or fraudulent misrepresentation, or for any other liability ` +
    `which cannot lawfully be limited. ${cp} and the Customer each acknowledge that the ` +
    `limitations in this clause are reasonable having regard to the charges payable.`,

  PAYMENT_TERMS: (d) =>
    `The Customer shall pay each undisputed invoice within ${d.final.replace(/,.*$/, "")} of the ` +
    `date of a valid invoice. Where the Customer disputes an invoice in good faith it shall notify ` +
    `the Supplier within ten business days, pay any undisputed portion when due, and the parties ` +
    `shall escalate the balance under the governance provisions of this Agreement. ` +
    `The Supplier may charge interest on overdue undisputed sums at the rate specified in the ` +
    `Late Payment of Commercial Debts (Interest) Act 1998.`,

  DATA_PRIVACY: (d, cp) =>
    `Where ${cp} processes personal data on behalf of the Customer in connection with this ` +
    `Agreement, it does so as processor and the Customer as controller. ${d.final}. ` +
    `The processor shall process personal data only on the Customer's documented instructions, ` +
    `shall ensure that persons authorised to process it are bound by confidentiality, and shall ` +
    `implement appropriate technical and organisational measures under Article 32 of the UK GDPR. ` +
    `The processor shall not engage a sub-processor without the Customer's prior written ` +
    `authorisation and shall assist the Customer in responding to data subject requests.`,

  CONFIDENTIALITY: (d) =>
    `Each party shall keep confidential all Confidential Information of the other party and shall ` +
    `not disclose it to any third party except to those of its personnel and professional advisers ` +
    `who need to know it for the purposes of this Agreement and who are bound by obligations no ` +
    `less onerous than these. The obligations in this clause shall survive termination and ` +
    `continue for ${d.final.toLowerCase().includes("perpet") ? "an unlimited period" : d.final.replace(/,.*$/, "")}. ` +
    `This clause does not apply to information which is or becomes public through no breach of ` +
    `this Agreement, was lawfully held before disclosure, or is required to be disclosed by law ` +
    `or any regulatory authority.`,

  WARRANTIES: (d, cp) =>
    `${cp} warrants that the Services shall be performed with reasonable skill and care by ` +
    `appropriately qualified personnel and in accordance with the Specification. ${d.final}. ` +
    `Where the Services do not conform, the Customer shall notify the Supplier and the Supplier ` +
    `shall at its own cost re-perform the non-conforming Services within a reasonable period. ` +
    `Except as expressly set out in this Agreement, all warranties, conditions and terms implied ` +
    `by statute or common law are excluded to the fullest extent permitted by law.`,

  AUTO_RENEWAL: (d) =>
    `This Agreement shall commence on the Effective Date and shall continue for the Initial Term. ` +
    `${d.final}. Either party may give notice of non-renewal in accordance with the notice period ` +
    `set out above, such notice to be given in writing to the address for notices in this ` +
    `Agreement. For the avoidance of doubt, failure to give notice within the notice window shall ` +
    `result in the Agreement renewing for the further term without further action by either party.`,

  INDEMNITY: (d, cp) =>
    `${d.final}. The indemnifying party shall indemnify, defend and hold harmless the indemnified ` +
    `party against all losses, damages, costs and reasonable legal expenses arising out of any ` +
    `third party claim falling within the scope of this clause, provided that the indemnified ` +
    `party notifies ${cp} promptly in writing, grants conduct of the defence, and does not settle ` +
    `without prior written consent, such consent not to be unreasonably withheld.`,

  IP_OWNERSHIP: (d) =>
    `${d.final}. Each party retains all right, title and interest in its own Background ` +
    `Intellectual Property. Nothing in this Agreement operates to transfer any Background ` +
    `Intellectual Property. To the extent that any Foreground Intellectual Property is created in ` +
    `the performance of the Services, the parties shall give effect to the allocation set out in ` +
    `this clause, and each shall execute such documents as the other may reasonably require to ` +
    `perfect it.`,

  GOVERNING_LAW: (d) =>
    `${d.final}. The parties irrevocably agree that the courts identified above shall have ` +
    `exclusive jurisdiction to settle any dispute or claim arising out of or in connection with ` +
    `this Agreement or its subject matter or formation, including non-contractual disputes or ` +
    `claims. Before commencing proceedings the parties shall use reasonable endeavours to resolve ` +
    `the dispute through the escalation procedure set out in this Agreement.`,

  INSURANCE: (d, cp) =>
    `${cp} shall maintain in force, with a reputable insurer carrying on business in the United ` +
    `Kingdom, the insurances set out in this clause: ${d.final}. Such insurance shall be ` +
    `maintained throughout the term and for six years afterwards. ${cp} shall on request produce ` +
    `a certificate of currency and shall notify the Customer promptly if any policy is cancelled ` +
    `or materially altered.`,
};

/**
 * The clause as it would appear in the document.
 *
 * Falls back to the decision's own summary for a category with no drafting
 * above, so a category added to the seed later still renders something in the
 * document pane rather than a blank.
 */
export function clauseText(d: PortfolioDecision, counterparty: string): string {
  const draft = DRAFTS[d.cat];
  return draft ? draft(d, counterparty) : `${d.summary} ${d.final}.`;
}

/** The heading a clause sits under, so the pane reads like a contract. */
export function clauseHeading(cat: string, index: number): string {
  const title = cat
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bIp\b/, "Intellectual Property");
  return `${index + 1}. ${title}`;
}

/** Every clause of one contract, in order, as document blocks. */
export function contractClauses(
  contract: PortfolioContract,
): Array<{ category: string; heading: string; text: string }> {
  return contract.decisions.map((d, i) => ({
    category: d.cat,
    heading: clauseHeading(d.cat, i),
    text: clauseText(d, contract.cp),
  }));
}
