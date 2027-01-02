/**
 * Captures signed-in screens of either brand's application.
 *
 * ── Why the API is answered from memory ───────────────────────────────────
 *
 * capture-screenshots.ts signs a JWT and drives the real dev server against
 * the real database, which is the right tool and is not available here: the
 * server awaits initPocketBase() before it listens, so a rotated admin
 * password means no page is reachable at all. This serves the built client and
 * answers each request from shared/demoSeed.ts instead.
 *
 * The screens are therefore the real components with the real seed, rendered
 * by the real router, but they are not a live login. Where a figure is
 * derived, it is derived by the product's own code: computePortfolio runs
 * here exactly as it runs in the server.
 *
 * ── The thing that made this worth writing down ───────────────────────────
 *
 * An unmocked endpoint does not fail loudly. It returns `{}`, the page reads a
 * field off it, and React renders the error boundary: the capture succeeds and
 * writes out a picture of a crash. Three screens in this project were captured
 * that way, on both brands, and the only reason it surfaced was the files
 * being suspiciously equal in size. So every route lists the endpoints it
 * needs, and the run fails if a screen's marker text is missing rather than
 * writing the image anyway.
 *
 *   npm run build
 *   BUSINESS_HOST=business.localhost npx tsx scripts/shoot-app-screens.ts
 */

import fs from "fs";
import path from "path";
import { pb } from "../server/pb";
import { computePortfolio } from "../server/services/portfolio";
import { getFeatureFlags } from "../server/services/featureFlags";
import { PORTFOLIO_CONTRACTS } from "../shared/demoSeed";
import { launchChrome, sleep, type CDP } from "./lib/cdp";

const PORT = Number(process.env.PORT ?? 3123);
const HOST = process.env.HOST ?? process.env.BUSINESS_HOST ?? "business.localhost";
const OUT = process.env.OUT ?? path.resolve(import.meta.dirname, "../client/public/screens/vidimus");
const WIDTH = Number(process.env.W ?? 1440);
const HEIGHT = Number(process.env.H ?? 1000);

/**
 * A fixed instant for every date the capture derives.
 *
 * The approvals screen prints a decision time to the minute, so with
 * Date.now() every capture differed from the last one and two builds could
 * never be compared: the one check this harness exists to support was the one
 * it broke. Anchored to 09:00 UTC on the current day, so the dates stay
 * current and a capture is reproducible for as long as it takes to compare
 * two builds.
 *
 * `CAPTURE_DATE=YYYY-MM-DD` overrides the day. That exists because "the
 * current day" stops being one day the moment a comparison spans midnight: a
 * baseline taken before it and a capture taken after it differ on every screen
 * that prints a date, and the diff reads as a regression in whatever was being
 * tested. It has cost two sessions now. Pass the baseline's own date to
 * compare against one taken earlier.
 */
const NOW = Date.parse(
  `${process.env.CAPTURE_DATE ?? new Date().toISOString().slice(0, 10)}T09:00:00Z`,
);
if (Number.isNaN(NOW)) throw new Error(`CAPTURE_DATE must be YYYY-MM-DD, got "${process.env.CAPTURE_DATE}"`);

/* ── Records, shaped as PocketBase returns them ───────────────────────────── */

const docs = PORTFOLIO_CONTRACTS.map((c, i) => ({
  id: `doc${i}`,
  company: "demo",
  status: "COMPLETE",
  contractType: c.type,
  counterpartyName: c.cp,
  contractValue: c.value,
  currency: "GBP",
  outcome: "SIGNED",
  originalName: c.name,
  folder: c.type,
  uploadedAt: new Date(NOW - c.daysAgo * 864e5).toISOString(),
}));
const results = PORTFOLIO_CONTRACTS.flatMap((c, i) =>
  c.decisions.map((d, j) => ({
    id: `doc${i}r${j}`,
    document: `doc${i}`,
    clauseCategory: d.cat,
    ragStatus: d.rag,
    escalationRequired: d.rag === "RED",
  })),
);
const decisions = PORTFOLIO_CONTRACTS.flatMap((c, i) =>
  c.decisions.map((d, j) => ({
    id: `doc${i}d${j}`,
    company: "demo",
    contract: `doc${i}`,
    clause_category: d.cat,
    human_action: d.action,
  })),
);

(pb as unknown as { collection: (n: string) => unknown }).collection = (name: string) => ({
  getFullList: async (opts?: { filter?: string }) => {
    if (name === "review_results") {
      return opts?.filter?.includes("escalationRequired")
        ? results.filter((r) => r.escalationRequired)
        : results;
    }
    return name === "uploaded_documents" ? docs : decisions;
  },
});

/* ── Derived payloads ─────────────────────────────────────────────────────── */

const asDoc = (d: (typeof docs)[number]) => ({
  id: d.id, originalName: d.originalName, status: d.status, uploadedAt: d.uploadedAt,
  contractType: d.contractType, counterpartyName: d.counterpartyName, contractValue: d.contractValue,
});

/** Grouped by contract type, which is what the library's folders are. */
function library() {
  const byType = new Map<string, typeof docs>();
  for (const d of docs) byType.set(d.contractType, [...(byType.get(d.contractType) ?? []), d]);
  return {
    folders: [...byType.entries()]
      .map(([name, ds]) => ({ name, count: ds.length, documents: ds.map(asDoc) }))
      .sort((a, b) => b.count - a.count),
    total: docs.length,
  };
}

/**
 * Counterparty behaviour, which is the screen the brief calls cap erosion:
 * the same counterparty settling below the playbook on the same clause,
 * contract after contract. The seed was written with that story in it, so this
 * counts it rather than inventing it.
 */
function patterns() {
  const cp = new Map<string, { counterparty: string; clauseCategory: string; redCount: number; amberCount: number; acceptedRed: number }>();
  const drift = new Map<string, { clauseCategory: string; totalRed: number; acceptedRed: number; driftPct: number }>();

  PORTFOLIO_CONTRACTS.forEach((c) => {
    for (const d of c.decisions) {
      if (d.rag === "GREEN") continue;
      const k = `${c.cp}|${d.cat}`;
      const row = cp.get(k) ?? { counterparty: c.cp, clauseCategory: d.cat, redCount: 0, amberCount: 0, acceptedRed: 0 };
      if (d.rag === "RED") row.redCount++;
      if (d.rag === "AMBER") row.amberCount++;
      if (d.action === "accepted") row.acceptedRed++;
      cp.set(k, row);

      const g = drift.get(d.cat) ?? { clauseCategory: d.cat, totalRed: 0, acceptedRed: 0, driftPct: 0 };
      if (d.rag === "RED") g.totalRed++;
      if (d.rag === "RED" && d.action === "accepted") g.acceptedRed++;
      drift.set(d.cat, g);
    }
  });
  for (const g of drift.values()) g.driftPct = g.totalRed ? Math.round((g.acceptedRed / g.totalRed) * 100) : 0;

  const counterpartyPatterns = [...cp.values()].filter((r) => r.acceptedRed > 0).sort((a, b) => b.acceptedRed - a.acceptedRed);

  /**
   * Per clause category: which counterparties, how many CONTRACTS, and what
   * they were worth.
   *
   * contractsAffected counted counterparties at first, which read as "1
   * contract accepted below playbook" on a seed whose whole point is one
   * counterparty settling the same liability cap four times. The screen was
   * right; the number behind it was answering a different question.
   */
  const byCategory = new Map<string, { parties: Set<string>; contracts: Set<string>; value: number }>();
  PORTFOLIO_CONTRACTS.forEach((c, i) => {
    for (const d of c.decisions) {
      if (d.rag === "GREEN" || d.action !== "accepted") continue;
      const g = byCategory.get(d.cat) ?? { parties: new Set<string>(), contracts: new Set<string>(), value: 0 };
      g.parties.add(c.cp);
      if (!g.contracts.has(`doc${i}`)) g.value += c.value;
      g.contracts.add(`doc${i}`);
      byCategory.set(d.cat, g);
    }
  });

  return {
    patterns: [...byCategory.entries()]
      .sort((a, b) => b[1].contracts.size - a[1].contracts.size)
      .map(([clauseCategory, g]) => ({
        type: "below_playbook_acceptance",
        message: `Settled below the playbook position on ${clauseCategory.replace(/_/g, " ").toLowerCase()} across ${g.contracts.size} contract${g.contracts.size === 1 ? "" : "s"}.`,
        severity: "warn" as const,
        clauseCategory,
        counterparties: [...g.parties],
        contractsAffected: g.contracts.size,
        valueAffected: g.value,
      })),
    clauseOutcomes: [],
    counterpartyPatterns,
    negotiationDrift: [...drift.values()].filter((g) => g.totalRed > 0).sort((a, b) => b.driftPct - a.driftPct),
    decisionSummary: null,
    currency: "GBP",
    reviewsAnalysed: docs.length,
  };
}

/**
 * The approvals queue, built from the escalations the seed already contains.
 *
 * An empty array rendered the empty state, which is a perfectly good screen of
 * nothing: the capture succeeded and the alt text on the homepage described an
 * approver, a clause and a recorded reason that were not in the picture. The
 * brief asks for request, decision, reason and approver, so this derives all
 * four from the contracts that carry a Red clause.
 */
function approvals() {
  const ROLE: Record<string, string> = { LIABILITY_CAP: "CFO", DATA_PRIVACY: "GC", AUTO_RENEWAL: "CFO" };
  const out: unknown[] = [];
  PORTFOLIO_CONTRACTS.forEach((c, i) => {
    for (const d of c.decisions) {
      if (d.rag !== "RED") continue;
      const role = ROLE[d.cat] ?? "GC";
      const decided = out.length > 0;
      out.push({
        id: `ap${i}`,
        documentId: `doc${i}`,
        documentName: c.name,
        counterpartyName: c.cp,
        contractValue: c.value,
        currency: "GBP",
        contractType: c.type,
        clauseCategory: d.cat,
        routedToRole: role,
        reason: d.reason,
        status: decided ? "APPROVED" : "PENDING",
        requestedBy: "Review pipeline",
        createdAt: new Date(NOW - c.daysAgo * 864e5).toISOString(),
        decidedAt: decided ? new Date(NOW - (c.daysAgo - 2) * 864e5).toISOString() : null,
        decidedByName: decided ? (role === "CFO" ? "Priya Raman" : "James Whitfield") : "",
        deciderRole: decided ? role : "",
        decisionReason: decided ? (d.reasonText ?? d.reason) : "",
      });
    }
  });
  return out;
}

/* ── Routes, each with what it needs and what proves it painted ───────────── */

interface Shot {
  file: string;
  url: string;
  /** Text that proves the data rendered rather than the shell or the boundary. */
  waitFor: string;
  /** Click this and capture what it writes into window.open(). */
  clickRendersReport?: string;
}

const SHOTS: Shot[] = [
  { file: "dashboard", url: "/app/legal/dashboard", waitFor: "Contracts reviewed" },
  { file: "approvals", url: "/app/legal/approvals", waitFor: "Nexus Solutions" },
  { file: "library", url: "/app/legal/library", waitFor: "Library" },
  { file: "counterparties", url: "/app/legal/patterns", waitFor: "Negotiation Intelligence" },
  {
    file: "monthly-report",
    url: "/app/legal/portfolio",
    // Checked inside the frame, which holds the report and not the page that
    // opened it. The first marker here was the portfolio's own heading, so a
    // perfectly good report capture was reported as a failure.
    waitFor: "Monthly Contract Report",
    clickRendersReport: "Generate monthly report",
  },
];

async function main() {
  const portfolio = await computePortfolio("demo");
  if (!portfolio) throw new Error("computePortfolio returned null");
  fs.mkdirSync(OUT, { recursive: true });

  const body = {
    "/api/portfolio": portfolio,
    "/api/company": {
      id: "demo", name: "Meridian Financial Technologies", sector: "Financial Services",
      jurisdiction: "England and Wales", role: "CUSTOMER", riskAppetite: "BALANCED",
      industry: "Financial Services", persona: "GENERAL_COUNSEL",
      /**
       * The business package, not "both". The monthly report titles itself
       * from it, and "both" resolves to the legal flavour: the business
       * brand's own report would have read "Monthly Legal Report". None of
       * the screens here are behind a legal-only feature.
       */
      package: "business",
      inbound_email: "meridian@inbox.example.test",
    },
    "/api/auth/me": { userId: "demo-user", email: "demo@example.test" },
    "/api/features": { tier: "growth", flags: getFeatureFlags("growth"), trialDaysRemaining: null, reviewsThisMonth: 12 },
    "/api/documents": docs.map(asDoc),
    "/api/documents/stats": {
      totalContracts: docs.length,
      totalValue: PORTFOLIO_CONTRACTS.reduce((a, c) => a + c.value, 0),
      redContracts: new Set(results.filter((r) => r.ragStatus === "RED").map((r) => r.document)).size,
      renewalsDue: 3,
    },
    "/api/library": library(),
    "/api/feedback/patterns": patterns(),
    "/api/accumulation/override-trend": [],
    /**
     * emailStatus needs `missing`, which the screen joins into a sentence.
     * Omitting it crashed the page, while mocking the endpoint as {} did not,
     * because then the whole banner is skipped: a less complete mock rendered
     * and a more complete one did not.
     *
     * Configured, because the banner it otherwise shows asks the reader to set
     * environment variables, which is a developer's problem and not something
     * to put in a picture of the product.
     */
    "/api/approvals": { approvals: approvals(), emailStatus: { configured: true, transport: "resend", missing: [] } },
  } as Record<string, unknown>;

  const session = await launchChrome(9840, WIDTH, HEIGHT);
  const { cdp } = session;
  const missed = new Set<string>();
  try {
    await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "*/api/*", requestStage: "Request" }] });
    const ws = (cdp as unknown as { ws: { on: (e: string, f: (b: Buffer) => void) => void } }).ws;
    ws.on("message", (raw: Buffer) => {
      const m = JSON.parse(raw.toString()) as { method?: string; params?: { requestId: string; request: { url: string } } };
      if (m.method !== "Fetch.requestPaused" || !m.params) return;
      const u = new URL(m.params.request.url).pathname;
      const hit = body[u];
      // An endpoint nobody mocked returns {} and the page renders a crash, so
      // name it rather than let the capture look successful.
      if (hit === undefined) missed.add(u);
      void cdp.send("Fetch.fulfillRequest", {
        requestId: m.params.requestId,
        responseCode: 200,
        responseHeaders: [{ name: "content-type", value: "application/json" }],
        body: Buffer.from(JSON.stringify(hit ?? {})).toString("base64"),
      });
    });
    /**
     * The page's own clock, shifted onto the same day as the mock data.
     *
     * `NOW` above only anchors the records the mocks return. Anything the page
     * computes from its own `Date` is the real system clock, and the monthly
     * report dates itself that way: it prints "Generated on 2 January 2027" in
     * two places, so that capture changed every midnight and compared unequal
     * against any baseline from the day before. Three of five screens were
     * reproducible and nobody had noticed which two were not.
     *
     * Shifted rather than frozen. A frozen `Date.now()` is a hazard around
     * anything that waits for time to pass, and React Query's retry and
     * refetch timing is exactly that; an offset keeps the clock monotonic and
     * only moves which day it is. Parsing is left alone, because the mock
     * records are ISO strings that must still read back as themselves.
     */
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => {
        const Real = Date;
        /**
         * Captured before anything is replaced. The first attempt wrapped Date
         * in a Proxy and then assigned Shifted.now, which a Proxy writes
         * through to the target, so Date.now became a function whose body
         * called Date.now. Every screen rendered the error boundary.
         */
        const realNow = Real.now.bind(Real);
        const shift = ${NOW} - realNow();
        class Shifted extends Real {
          constructor(...args) {
            if (args.length === 0) super(realNow() + shift);
            else super(...args);
          }
          static now() { return realNow() + shift; }
        }
        window.Date = Shifted;
      })()`,
    });
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });

    let failed = 0;
    for (const shot of SHOTS) {
      await cdp.send("Page.navigate", { url: `http://${HOST}:${PORT}${shot.url}` });
      await sleep(2600);

      if (shot.clickRendersReport) {
        await openInFrame(cdp, shot.clickRendersReport);
        await sleep(1400);
      }

      const painted = await cdp.send<{ result: { value: boolean } }>("Runtime.evaluate", {
        expression: `(() => {
          const f = document.getElementById('__capture_frame');
          const root = f ? f.contentDocument.body : document.body;
          // Case-insensitive: innerText returns what CSS rendered, and the
          // report's masthead is text-transform: uppercase, so an exactly
          // cased marker failed on a capture that was perfectly good.
          return !!root && root.innerText.toLowerCase().includes(${JSON.stringify(shot.waitFor.toLowerCase())});
        })()`,
        returnByValue: true,
      });

      const png = await cdp.send<{ data: string }>("Page.captureScreenshot", { format: "webp", quality: 88, captureBeyondViewport: false });
      process.stdout.write(`  ${shot.file.padEnd(18)} `);
      if (!painted.result.value) {
        failed++;
        const sample = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: `(() => { const f = document.getElementById('__capture_frame');
            const root = f ? f.contentDocument.body : document.body;
            return JSON.stringify({ frame: !!f, text: (root ? root.innerText : "").slice(0, 220) }); })()`,
          returnByValue: true,
        });
        console.log(`MARKER MISSING ("${shot.waitFor}") — not written`);
        console.log(`    ${sample.result.value}`);
        continue;
      }
      fs.writeFileSync(path.join(OUT, `${shot.file}.webp`), Buffer.from(png.data, "base64"));
      console.log(`${Math.round(Buffer.from(png.data, "base64").byteLength / 1024)} kB`);
    }

    if (missed.size) console.log(`\n  unmocked endpoints (returned {}): ${[...missed].join(" ")}`);
    if (failed) process.exitCode = 1;
  } finally {
    session.stop();
  }
}

/** Stubs window.open so a report that writes itself into one can be captured. */
async function openInFrame(cdp: CDP, label: string) {
  await cdp.send("Runtime.evaluate", {
    expression: `(() => {
      window.open = function () {
        const f = document.createElement('iframe');
        f.id = '__capture_frame';
        f.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:2147483647;background:#fff';
        document.body.appendChild(f);
        try { f.contentWindow.print = function () {}; } catch (e) {}
        return { document: f.contentDocument, focus() {}, print() {}, close() {}, get closed() { return false; } };
      };
      const el = Array.from(document.querySelectorAll('button,[role=button]'))
        .find(b => (b.textContent || '').trim() === ${JSON.stringify(label)});
      if (el) el.click();
      return !!el;
    })()`,
    returnByValue: true,
  });
  // document.write replaces the frame's document, so print is stubbed again.
  await sleep(900);
  await cdp.send("Runtime.evaluate", {
    expression: `(() => { const f = document.getElementById('__capture_frame');
      if (f && f.contentWindow) { try { f.contentWindow.print = function () {}; } catch (e) {} } })()`,
  });
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
