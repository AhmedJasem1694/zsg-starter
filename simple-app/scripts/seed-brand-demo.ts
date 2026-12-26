/**
 * The demo, set up for one brand or the other.
 *
 *   npx tsx scripts/seed-brand-demo.ts --package legal
 *   npx tsx scripts/seed-brand-demo.ts --package business
 *
 * ── Why this is one dataset and not two ────────────────────────────────────
 *
 * The obvious reading of "two demo seeds" is two sets of contracts, one per
 * brand. That would contradict the thing the architecture is built on: review
 * and decision data are shared across brands and are never forked. Two demo
 * datasets would be the first fork, and the first place someone later looks
 * when deciding whether a `brand` column on `uploaded_documents` is
 * acceptable.
 *
 * So there is one portfolio, seeded by seed-demo-portfolio.ts and
 * seed-meridian-demo.ts, and this script decides which of it the demo account
 * can see and which story the demo tells. That is also the truthful demo: the
 * two brands really are one product over one database, and a demo that
 * implied otherwise would be selling something that does not exist.
 *
 * ── What each package shows ────────────────────────────────────────────────
 *
 * legal     The split-view review, the playbook, and Nexus Solutions as
 *           counterparty memory: a liability cap that eroded across four
 *           contracts because each concession was recorded with its reason.
 *
 * business  A contract approved above policy with the cap conceded, the total
 *           value sitting under conceded positions, and the monthly pack.
 *
 * Idempotent. It writes one field on the company and reports on data the other
 * seeds own; it creates no contracts of its own and deletes nothing.
 */

import { pb, initPocketBase } from "../server/pb.js";
import { packageOf, featuresFor, brandForPackage, BRANDS, type PackageId } from "../shared/brand.js";

type PB = Record<string, unknown> & { id: string };

const money = (v: number) => "£" + Math.round(v).toLocaleString("en-GB");

function parsePackage(argv: string[]): PackageId {
  const i = argv.indexOf("--package");
  const raw = i >= 0 ? argv[i + 1] : undefined;
  if (!raw) {
    throw new Error("Usage: seed-brand-demo.ts --package legal|business|both");
  }
  const pkg = packageOf(raw);
  // packageOf falls back to "both" on anything it does not recognise, which is
  // right for reading a database column and wrong for reading an argument: a
  // typo here should stop, not silently seed the wrong demo.
  if (pkg === "both" && raw.trim().toLowerCase() !== "both") {
    throw new Error(`Unrecognised package "${raw}". Use legal, business or both.`);
  }
  return pkg;
}

/**
 * Field names, because the two collections disagree.
 *
 * `decision_events` is snake_case and links to a document through `contract`.
 * `review_results` is camelCase and links through `document`. Neither is going
 * to change, so they are named here once rather than guessed at each call
 * site. A wrong name does not throw: PocketBase returns undefined and the
 * filter quietly matches nothing, which is how the first version of this
 * script reported zero liability cap decisions against six that exist.
 */
const EVENT = {
  contract: "contract",
  clauseCategory: "clause_category",
  action: "human_action",
  finalPosition: "human_final_position",
  counterparty: "counterparty",
  reasonCategory: "reasoning_category",
  reasonText: "reasoning_text",
} as const;

const RESULT = { document: "document", clauseCategory: "clauseCategory", rag: "ragStatus" } as const;

/** The counterparty whose cap eroded, and the decisions that eroded it. */
async function legalStory(cid: string) {
  const docs = (await pb.collection("uploaded_documents").getFullList({
    filter: `company = "${cid}"`,
  })) as PB[];

  const nexus = docs.filter((d) =>
    String(d["counterpartyName"] ?? "").toLowerCase().includes("nexus"),
  );

  const rules = (await pb.collection("playbook_rules").getFullList({
    filter: `company = "${cid}"`,
  })) as PB[];

  console.log("\n── What the legal demo shows ───────────────────────────────");
  console.log(`  Playbook positions            ${rules.length}`);
  console.log(`  Nexus Solutions contracts     ${nexus.length}`);

  if (nexus.length === 0) {
    console.log("\n  Nothing to show. Run scripts/seed-meridian-demo.ts first:");
    console.log("  the counterparty memory is its data, not this script's.");
    return;
  }

  // The cap erosion, read back from the recorded decisions rather than
  // asserted. If the seed changes, this reports the new shape instead of
  // repeating a figure that stopped being true.
  const events = (await pb.collection("decision_events").getFullList({
    filter: `company = "${cid}"`,
  }).catch(() => [])) as PB[];

  const capEvents = events.filter(
    (e) =>
      String(e[EVENT.counterparty] ?? "").toLowerCase().includes("nexus") &&
      String(e[EVENT.clauseCategory] ?? "").toUpperCase().includes("LIABILITY"),
  );

  console.log(`  Liability cap decisions       ${capEvents.length}, each with its reason recorded`);
  for (const e of capEvents) {
    const doc = docs.find((d) => d.id === String(e[EVENT.contract]));
    const name = String(doc?.["originalName"] ?? "a contract").slice(0, 44);
    const outcome = String(e[EVENT.finalPosition] ?? e[EVENT.action] ?? "").slice(0, 58);
    console.log(`    ${name.padEnd(46)} ${outcome}`);
  }
  console.log("\n  The point: nobody decided to erode the cap. Each of those was a");
  console.log("  defensible call on its own, and the record is the only reason the");
  console.log("  pattern is visible at all.");
}

/** The contract approved above policy, and what the portfolio conceded. */
async function businessStory(cid: string) {
  const docs = (await pb.collection("uploaded_documents").getFullList({
    filter: `company = "${cid}"`,
  })) as PB[];

  const approvals = (await pb.collection("approval_requests").getFullList({
    filter: `company = "${cid}"`,
  }).catch(() => [])) as PB[];

  const events = (await pb.collection("decision_events").getFullList({
    filter: `company = "${cid}"`,
  }).catch(() => [])) as PB[];

  console.log("\n── What the business demo shows ────────────────────────────");

  const results = (await pb.collection("review_results").getFullList({
    filter: `document.company = "${cid}"`,
  }).catch(() => [])) as PB[];

  /**
   * A concession is accepting a clause the review flagged.
   *
   * Not simply "accepted": most decisions here are acceptances, and accepting
   * a GREEN clause concedes nothing. What the business gave away is where the
   * review said Red or Amber and somebody accepted it anyway. So the decision
   * is joined back to the clause it was made on, by document and category.
   *
   * Computed, never asserted. The whole demo is built so its figures
   * reconcile, and a concessions total typed in as a constant would be the one
   * number on the screen that nothing backs. It is also the number a buyer
   * asks about.
   *
   * On the seed as it stands the three candidate definitions give:
   *
   *   Red and Amber   7 clauses, 7 contracts, £1,307,000   <- used
   *   Red only        4 clauses, 4 contracts,   £340,000
   *   Amber only      3 clauses, 3 contracts,   £967,000
   *
   * Red and Amber is the honest one: Amber means the review asked for a
   * change and did not get it, which is a concession whatever it is called.
   * Red only is worth knowing because £340,000 is exactly the value at risk
   * seed-demo-portfolio.ts asserts, which is a useful check that this join is
   * computing what it thinks it is.
   *
   * Note for anyone expecting £1.06M: that figure is not derivable from this
   * data under any of the three. If it is the target, the seed needs changing;
   * printing it here would make this the one number on the demo that is
   * simply typed in.
   */
  const flagged = new Set(
    results
      .filter((r) => ["RED", "AMBER"].includes(String(r[RESULT.rag] ?? "").toUpperCase()))
      .map((r) => `${r[RESULT.document]}|${String(r[RESULT.clauseCategory] ?? "").toUpperCase()}`),
  );

  const concessions = events.filter(
    (e) =>
      String(e[EVENT.action] ?? "").toLowerCase().includes("accept") &&
      flagged.has(
        `${e[EVENT.contract]}|${String(e[EVENT.clauseCategory] ?? "").toUpperCase()}`,
      ),
  );

  const concededDocIds = new Set(concessions.map((e) => String(e[EVENT.contract])));
  const conceded = docs.filter((d) => concededDocIds.has(d.id));
  const concededValue = conceded.reduce(
    (sum, d) => sum + (Number(d["contractValue"]) || 0),
    0,
  );

  const capApprovals = approvals.filter((a) =>
    String(a["reason"] ?? "").toLowerCase().includes("cap"),
  );

  console.log(`  Clauses conceded against the review  ${concessions.length}`);
  console.log(`  Contracts carrying one               ${conceded.length}`);
  console.log(`  Value sitting under those positions  ${money(concededValue)}`);
  console.log(`  Approvals raised on the cap          ${capApprovals.length}`);

  for (const a of capApprovals.slice(0, 3)) {
    const doc = docs.find((d) => d.id === String(a["document"]));
    console.log(
      `    ${String(doc?.["originalName"] ?? "a contract").slice(0, 42).padEnd(44)} ` +
        `${String(a["routedToRole"] ?? "")} · ${String(a["status"] ?? "")}`,
    );
  }

  if (conceded.length === 0) {
    console.log("\n  Nothing to show. Run scripts/seed-demo-portfolio.ts and");
    console.log("  scripts/seed-meridian-demo.ts first.");
    return;
  }

  console.log("\n  The point: every one of those was approved by somebody, with a");
  console.log("  reason, and the total is what the business actually gave away.");
  console.log("  The monthly pack is the same figures, on paper, once a month.");
}

async function main() {
  const pkg = parsePackage(process.argv.slice(2));
  await initPocketBase();

  const companies = (await pb.collection("companies").getFullList()) as PB[];
  const company = companies.find((c) =>
    String(c["name"] ?? "").toLowerCase().includes("meridian"),
  );
  if (!company) throw new Error("Meridian demo company not found. Run scripts/seed-meridian-demo.ts first.");

  /**
   * The one write this script makes.
   *
   * PocketBase silently drops a write to a field the schema does not have, so
   * the value is read back rather than assumed. That failure mode has cost
   * time here before: the update returns success and the column stays empty.
   */
  await pb.collection("companies").update(company.id, { package: pkg });
  const after = (await pb.collection("companies").getOne(company.id)) as PB;
  const stored = after["package"];

  if (packageOf(stored as string) !== pkg) {
    throw new Error(
      `package did not persist (read back ${JSON.stringify(stored)}). ` +
        `The companies collection is probably missing the field: run npm run pb:setup.`,
    );
  }

  const features = featuresFor(pkg);
  const brand = BRANDS[brandForPackage(pkg)];

  console.log(`Company   ${company["name"]}`);
  console.log(`Package   ${pkg}`);
  console.log(`Brand     ${brand.name}  (${brand.canonicalDomain ?? "host-scoped"})`);
  console.log(
    `Grants    executive ${features.executive ? "yes" : "no "} · ` +
      `bulk review ${features.bulkReview ? "yes" : "no "} · ` +
      `playbook editing ${features.playbookEditing ? "yes" : "no"}`,
  );

  if (features.playbookEditing) await legalStory(company.id);
  if (features.executive) await businessStory(company.id);

  console.log("\nDone. The data is unchanged; only what this account can see is.");
}

main()
  .catch((e) => {
    console.error("SEED FAILED:", (e as Error)?.stack ?? (e as Error)?.message ?? e);
    process.exitCode = 1;
  })
  // initPocketBase installs a token-refresh interval, so the process never
  // exits on its own.
  .finally(() => process.exit(process.exitCode ?? 0));
