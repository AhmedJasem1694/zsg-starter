/**
 * Demo portfolio seed: 35 contracts, one shared dataset.
 *
 * Every screen reads this: Library, dashboard, Portfolio Risk, Negotiation
 * Intelligence, Timings and the monthly report. The figures are chosen so they
 * reconcile rather than being asserted anywhere:
 *
 *   total value          4,200,000   sum of contractValue across 35 contracts
 *   value at risk          340,000   sum of contractValue for contracts with a RED clause
 *
 * Value at risk is computed by the portfolio route as the value of every
 * document carrying at least one RED result, so exactly four contracts here
 * carry RED and their values sum to 340,000. Adding a RED clause anywhere else
 * changes that figure.
 *
 * The intelligence is emergent, not seeded. Liability cap erosion appears
 * because Nexus genuinely accepted below the playbook on four contracts, and
 * auto-renewal exposure appears because Halcyon genuinely has renewal clauses
 * inside the notice red line. Neither is written anywhere as a finding.
 *
 * Idempotent: deletes only records tagged source = "demo_seed" and recreates
 * them. Documents uploaded by hand are never touched.
 *
 * Run:  npx tsx scripts/seed-demo-portfolio.ts
 */

import "dotenv/config";
import { initPocketBase, pb } from "../server/pb.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PB = Record<string, any>;

const SEED_TAG = "demo_seed";
const DEMO_USER = "demo@zanelegal.ai";

// Reference point for the 90 day spread. Passed in rather than read from the
// clock so a re-run produces the same dates.
/**
 * Anchor for every relative date below. Defaults to now, so a re-seed always
 * lands in the current month: the monthly report windows on the current month
 * and a frozen anchor made it render zeros the moment that month passed.
 * Set SEED_TODAY to pin it for a reproducible fixture.
 */
const TODAY = new Date(process.env.SEED_TODAY ?? Date.now());

/**
 * Renewal dates. The seed previously wrote none at all, so "Renewals due next
 * quarter" and the Timings view were empty whatever the review dates said.
 * Every fourth contract renews inside the 90 day window the dashboard and the
 * monthly report both use; the rest sit six to eighteen months out.
 */
const daysAheadIso = (d: number) =>
  new Date(TODAY.getTime() + d * 86_400_000).toISOString().replace("T", " ");
function renewalFor(index: number): { renewalDate: string; autoRenewal: boolean; noticePeriodDays: number } {
  const soon = index % 4 === 0;
  const days = soon ? 12 + ((index * 7) % 75) : 190 + ((index * 23) % 360);
  return {
    renewalDate: daysAheadIso(days),
    autoRenewal: index % 3 !== 0,
    noticePeriodDays: [30, 60, 90][index % 3],
  };
}
const daysAgoIso = (d: number) => {
  const t = new Date(TODAY.getTime() - d * 86_400_000);
  return t.toISOString().replace("T", " ");
};

import { clauseHeading, clauseText } from "../shared/demoClauseText.js";
import {
  PORTFOLIO_CONTRACTS as CONTRACTS,
  type PortfolioContract as Contract,
  type PortfolioDecision as Decision,
} from "../shared/demoSeed.js";
// Moved to shared/demoSeed.ts so the homepage figures can be computed from
// this data rather than typed alongside it. See the header there.

// ── Negotiation rounds, used by the counterparty profiles ─────────────────────
// Nexus takes three rounds to close, DataFlow and Acme take one or two.
type Move = { thread: string; cat: string; round: number; proposer: "us" | "counterparty"; cp: string; us: string; movement: string; outcome: string; landing: string };
const NEGOTIATIONS: Array<{ counterparty: string; moves: Move[] }> = [
  { counterparty: "Nexus Solutions Ltd", moves: [
    { thread: "nexus-msa", cat: "limitation_of_liability", round: 1, proposer: "us", cp: "", us: "24 months of fees with carve-outs", movement: "Opened at our preferred cap", outcome: "proposed", landing: "" },
    { thread: "nexus-msa", cat: "limitation_of_liability", round: 2, proposer: "counterparty", cp: "Will only offer 12 months", us: "Held at 24 months", movement: "Countered hard to 12 months", outcome: "countered", landing: "" },
    { thread: "nexus-msa", cat: "limitation_of_liability", round: 3, proposer: "counterparty", cp: "Refuses to move above 12 months", us: "Conceded 12 months, kept carve-outs", movement: "Held firm across three rounds", outcome: "rejected", landing: "12 months of fees, carve-outs retained" },
    { thread: "nexus-sow", cat: "limitation_of_liability", round: 1, proposer: "counterparty", cp: "12 months and resists the data breach carve-out", us: "24 months with data breach carved out", movement: "Reopened the cap and the carve-out", outcome: "countered", landing: "" },
    { thread: "nexus-sow", cat: "limitation_of_liability", round: 2, proposer: "us", cp: "Still refuses the carve-out", us: "Escalated to GC", movement: "Escalated rather than conceded", outcome: "countered", landing: "" },
    { thread: "nexus-sow", cat: "limitation_of_liability", round: 3, proposer: "counterparty", cp: "Final position, no carve-out", us: "Accepted under protest", movement: "Rejected the data breach carve-out outright", outcome: "rejected", landing: "12 months, data breach not carved out" },
  ] },
  { counterparty: "DataFlow Technologies", moves: [
    { thread: "dataflow-reseller", cat: "ip_ownership", round: 1, proposer: "us", cp: "", us: "Assignment of bespoke deliverables", movement: "Asked for assignment", outcome: "proposed", landing: "" },
    { thread: "dataflow-reseller", cat: "ip_ownership", round: 2, proposer: "counterparty", cp: "Will license, not assign", us: "Perpetual licence acceptable", movement: "Settled in the second round", outcome: "accepted", landing: "Perpetual licence to deliverables" },
    { thread: "dataflow-sow", cat: "payment_terms", round: 1, proposer: "counterparty", cp: "Asked for 45 days", us: "30 days preferred", movement: "Counterparty sought longer terms", outcome: "countered", landing: "" },
    { thread: "dataflow-sow", cat: "payment_terms", round: 2, proposer: "us", cp: "Agreed 45 days on services only", us: "45 days, this SOW only", movement: "Settled in the second round", outcome: "accepted", landing: "45 days, this SOW only" },
  ] },
  { counterparty: "Acme Technologies Ltd", moves: [
    { thread: "acme-msa", cat: "limitation_of_liability", round: 1, proposer: "us", cp: "", us: "24 months of fees with carve-outs", movement: "Opened at our preferred cap", outcome: "proposed", landing: "" },
    { thread: "acme-msa", cat: "limitation_of_liability", round: 2, proposer: "counterparty", cp: "Accepts 24 months with carve-outs", us: "24 months of fees", movement: "Accepted our position first time", outcome: "accepted", landing: "24 months of fees, carve-outs retained" },
  ] },
  { counterparty: "Halcyon Systems", moves: [
    { thread: "halcyon-platform", cat: "auto_renewal", round: 1, proposer: "us", cp: "", us: "90 day notice of non-renewal", movement: "Asked for a 90 day window", outcome: "proposed", landing: "" },
    { thread: "halcyon-platform", cat: "auto_renewal", round: 2, proposer: "counterparty", cp: "Standard terms are a 14 day window", us: "Pressed for 90 days", movement: "Refused to extend the notice window", outcome: "rejected", landing: "14 day notice window" },
  ] },
];

// ── Approvals waiting on a decision ───────────────────────────────────────────
// Two CFO, one Board, each pinned to a contract that genuinely warrants it.
const APPROVALS: Array<{ contract: string; role: string; reason: string; clauseCategory: string }> = [
  { contract: "Nexus Solutions, Statement of Work Q2", role: "CFO", clauseCategory: "LIABILITY_CAP",
    reason: "data protection breach sits inside the liability cap, against the playbook red line" },
  { contract: "Halcyon Systems, Platform Subscription", role: "CFO", clauseCategory: "AUTO_RENEWAL",
    reason: "contract renewed automatically without commercial review and a further 12 months is now committed" },
  { contract: "Nexus Solutions, Master Services Agreement", role: "BOARD", clauseCategory: "LIABILITY_CAP",
    reason: "contract value is the largest in the portfolio and the cap sits below the stated playbook position" },
];

async function main() {
  await initPocketBase();

  const cos = await pb.collection("companies").getFullList();
  const company = cos.find((c: PB) => String(c.name ?? "").toLowerCase().includes("meridian"));
  if (!company) throw new Error("Meridian demo company not found");
  const cid = company.id as string;

  // Fail before writing anything if the spec arithmetic does not hold.
  const total = CONTRACTS.reduce((s, c) => s + c.value, 0);
  const redDocs = CONTRACTS.filter((c) => c.decisions.some((d) => d.rag === "RED"));
  const atRisk = redDocs.reduce((s, c) => s + c.value, 0);
  console.log(`Company: ${company.name}`);
  console.log(`Contracts: ${CONTRACTS.length} | total ${total.toLocaleString("en-GB")} | at risk ${atRisk.toLocaleString("en-GB")} across ${redDocs.length} contracts`);
  if (CONTRACTS.length !== 35) throw new Error(`Expected 35 contracts, found ${CONTRACTS.length}`);
  if (total !== 4_200_000) throw new Error(`Expected total 4,200,000, computed ${total}`);
  if (atRisk !== 340_000) throw new Error(`Expected value at risk 340,000, computed ${atRisk}`);

  await pb.collection("companies").update(cid, { subscription_tier: "team" }).catch(() => {});

  // ── Clear the prior seed, and only the prior seed ───────────────────────────
  const priorDocs = await pb.collection("uploaded_documents").getFullList({ filter: `company = "${cid}" && source = "${SEED_TAG}"` }).catch(() => [] as PB[]);
  for (const d of priorDocs) {
    for (const coll of ["review_results", "extracted_clauses"]) {
      const rows = await pb.collection(coll).getFullList({ filter: `document = "${d.id}"` }).catch(() => [] as PB[]);
      for (const r of rows) await pb.collection(coll).delete(r.id).catch(() => {});
    }
    const des = await pb.collection("decision_events").getFullList({ filter: `contract = "${d.id}"` }).catch(() => [] as PB[]);
    for (const e of des) await pb.collection("decision_events").delete(e.id).catch(() => {});
    const aps = await pb.collection("approval_requests").getFullList({ filter: `document = "${d.id}"` }).catch(() => [] as PB[]);
    for (const a of aps) await pb.collection("approval_requests").delete(a.id).catch(() => {});
    await pb.collection("uploaded_documents").delete(d.id).catch(() => {});
  }
  const priorNeg = await pb.collection("negotiation_events").getFullList({ filter: `company = "${cid}" && source = "${SEED_TAG}"` }).catch(() => [] as PB[]);
  for (const n of priorNeg) await pb.collection("negotiation_events").delete(n.id).catch(() => {});
  console.log(`Cleared prior seed: ${priorDocs.length} contracts, ${priorNeg.length} negotiation events`);

  // Approvals whose contract no longer exists. Earlier seed generations left
  // these behind, and they render in the queue as "Contract no longer in the
  // library", burying the real ones. They cannot be acted on, so they go.
  {
    const liveDocs = await pb.collection("uploaded_documents").getFullList({ filter: `company = "${cid}"`, fields: "id" }).catch(() => [] as PB[]);
    const liveIds = new Set(liveDocs.map((d) => d.id));
    const allApprovals = await pb.collection("approval_requests").getFullList({ filter: `company = "${cid}"` }).catch(() => [] as PB[]);
    const orphans = allApprovals.filter((a) => !liveIds.has(String(a["document"] ?? "")));
    for (const o of orphans) await pb.collection("approval_requests").delete(o.id).catch(() => {});
    if (orphans.length) console.log(`Cleared ${orphans.length} orphaned approval request(s) pointing at deleted contracts`);
  }

  // ── Contracts, reviews, decisions, audit ───────────────────────────────────
  const docIdByName = new Map<string, string>();
  const resultIdByDocCat = new Map<string, string>();
  let rrCount = 0, deCount = 0, auditCount = 0, ecCount = 0;

  let contractIndex = 0;
  for (const c of CONTRACTS) {
    const reviewedAt = daysAgoIso(c.daysAgo);
    const renewal = renewalFor(contractIndex++);
    const doc = await pb.collection("uploaded_documents").create({
      company: cid,
      filename: `${SEED_TAG}_${c.name.replace(/[^a-z0-9]/gi, "_").slice(0, 40)}.pdf`,
      originalName: c.name,
      contractType: c.type,
      status: "COMPLETE",
      counterpartyName: c.cp,
      reviewType: "INBOUND",
      governingLaw: "England & Wales",
      jurisdiction: "England & Wales",
      currency: "GBP",
      contractValue: c.value,
      reviewedAt,
      renewalDate: renewal.renewalDate,
      autoRenewal: renewal.autoRenewal,
      noticePeriodDays: renewal.noticePeriodDays,
      source: SEED_TAG,
      draft: false,
    });
    docIdByName.set(c.name, doc.id);

    let clauseIndex = 0;
    for (const d of c.decisions) {
      const result = await pb.collection("review_results").create({
        document: doc.id,
        clauseCategory: d.cat,
        ragStatus: d.rag,
        clauseSummary: d.summary,
        whyItMatters: d.summary,
        recommendedAction: d.rag === "GREEN" ? "Position acceptable as drafted." : `Negotiate toward playbook: ${d.final}.`,
        suggestedFallback: d.rag === "GREEN" ? "" : d.final,
        businessSummary: d.summary,
        confidenceLabel: "High",
        escalationRequired: d.rag === "RED",
        escalationTrigger: d.rag === "RED" ? d.reason : "",
      });
      resultIdByDocCat.set(`${doc.id}:${d.cat}`, result.id);
      rrCount++;

      /**
       * The clause as it reads in the document.
       *
       * Without this the split view has nothing to show in its left pane and
       * renders "No document text is available for this contract", because
       * GET /api/documents/:id/text falls back to extracted_clauses when the
       * original file is not on disk, and a seeded document never has one.
       *
       * Offsets are deliberately omitted. They anchor highlighting into parsed
       * file text, and there is no file here; the endpoint's clause-based
       * reconstruction does not use them.
       */
      const body = clauseText(d, c.cp);
      await pb.collection("extracted_clauses").create({
        document: doc.id,
        clauseCategory: d.cat,
        rawText: `${clauseHeading(d.cat, clauseIndex)}\n\n${body}`,
        normalisedSummary: d.summary,
        confidence: 0.92,
      });
      clauseIndex++;
      ecCount++;

      await pb.collection("decision_events").create({
        company: cid,
        user: DEMO_USER,
        contract: doc.id,
        counterparty: c.cp,
        clause_category: d.cat,
        zane_recommendation: d.rag === "GREEN" ? "accept" : d.rag === "RED" ? "reject" : "negotiate",
        zane_suggested_text: "",
        human_action: d.action,
        human_final_position: d.final,
        override_reason: d.reason,
        reasoning_category: d.reasonCategory ?? "",
        reasoning_text: d.reasonText ?? "",
      });
      deCount++;
    }

    // Audit entries carry the review date, not today's date.
    for (const [action, detail] of [
      ["document_uploaded", { originalName: c.name, counterparty: c.cp }],
      ["review_completed", { clauses: c.decisions.length, red: c.decisions.filter((d) => d.rag === "RED").length }],
    ] as const) {
      await pb.collection("audit_log").create({
        company: cid, companyId: cid, user: DEMO_USER, userId: DEMO_USER,
        action, entity_type: "document", entityType: "document",
        entity_id: doc.id, entityId: doc.id,
        detail: JSON.stringify(detail),
        created: reviewedAt,
      }).catch(() => {});
      auditCount++;
    }
  }
  console.log(`Contracts ${CONTRACTS.length} | review_results ${rrCount} | extracted_clauses ${ecCount} | decision_events ${deCount} | audit ${auditCount}`);

  // ── Negotiation events ─────────────────────────────────────────────────────
  let neCount = 0;
  for (const cp of NEGOTIATIONS) {
    for (const m of cp.moves) {
      await pb.collection("negotiation_events").create({
        company: cid, contract: "", counterparty: cp.counterparty,
        thread_id: `<${m.thread}@demo-seed>`, clause_category: m.cat, round: m.round,
        proposer: m.proposer, counterparty_position: m.cp, our_position: m.us,
        movement: m.movement, outcome: m.outcome, final_landing: m.landing, source: SEED_TAG,
      }).catch(() => {});
      neCount++;
    }
  }
  console.log(`negotiation_events ${neCount}`);

  // ── Pending approvals ──────────────────────────────────────────────────────
  let apCount = 0;
  for (const a of APPROVALS) {
    const docId = docIdByName.get(a.contract);
    if (!docId) { console.warn(`  approval skipped, contract not found: ${a.contract}`); continue; }
    await pb.collection("approval_requests").create({
      company: cid,
      document: docId,
      result: resultIdByDocCat.get(`${docId}:${a.clauseCategory}`) ?? "",
      clauseCategory: a.clauseCategory,
      routedToRole: a.role,
      reason: a.reason,
      requestedBy: DEMO_USER,
      status: "PENDING",
    });
    apCount++;
  }
  console.log(`approval_requests ${apCount} pending (${APPROVALS.filter((a) => a.role === "CFO").length} CFO, ${APPROVALS.filter((a) => a.role === "BOARD").length} Board)`);

  console.log("\nSeed complete.");
}

main()
  .catch((e) => { console.error("SEED FAILED:", e?.stack ?? e?.message ?? e); process.exitCode = 1; })
  .finally(() => process.exit(process.exitCode ?? 0));
