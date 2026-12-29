/**
 * The homepage hero capture, for either brand.
 *
 * ── Why this is not capture-screenshots.ts ─────────────────────────────────
 *
 * That script signs a JWT, sets it as a cookie and drives the real dev server
 * against the real seeded database. It is the right tool when the database is
 * reachable, and it still owns every other capture on the site.
 *
 * It cannot produce this one. The hero is a picture of the application, the
 * application reads the database, and `server/index.ts` awaits
 * `initPocketBase()` before it listens, so a rotated admin password means no
 * page is reachable at all rather than merely unpopulated. The marketing site
 * then cannot be rebuilt because of a credential that marketing does not use.
 *
 * So this takes the other route: it serves the built client, computes the
 * payload from `shared/demoSeed.ts`, and fulfils the two API calls the screen
 * makes from memory. The important part is that it does not reimplement the
 * aggregation. It feeds PocketBase-shaped records to the real
 * `computePortfolio()` by standing in for `pb.collection`, so the numbers on
 * the hero are produced by the same function that produces them in the
 * product. A second implementation would be free to drift, and this screen's
 * whole job is to be a true picture of the first one.
 *
 * ── Usage ─────────────────────────────────────────────────────────────────
 *
 *   npm run build
 *   BUSINESS_HOST=business.localhost npx tsx scripts/capture-hero.ts business
 *
 * Takes "legal" or "business"; defaults to business, which is the one that
 * needed making. Writes both the 2x file and the 1440-wide companion named by
 * that brand's `heroImage` / `heroImage1440`.
 */

import fs from "fs";
import path from "path";
import { pb } from "../server/pb";
import { computePortfolio } from "../server/services/portfolio";
import { PORTFOLIO_CONTRACTS } from "../shared/demoSeed";
import { getFeatureFlags } from "../server/services/featureFlags";
import { BRANDS, type BrandId } from "../shared/brand";
import { launchChrome, sleep, type CDP } from "./lib/cdp";

const BRAND = (process.argv[2] ?? "business") as BrandId;
const PORT = Number(process.env.PORT ?? 3123);
const BUSINESS_HOST = process.env.BUSINESS_HOST ?? "business.localhost";
const OUT_DIR = path.resolve(import.meta.dirname, "../client/public/images");

const WIDTH = 1440;
const HEIGHT = 900;
const MAX_BYTES = 200 * 1024;
const QUALITY_STEPS = [92, 85, 78, 70, 60, 50];

/** The screen, and the text that proves the data painted rather than a shell. */
const ROUTE = "/app/legal/portfolio";
const MARKER = "Where is your risk concentrated?";
const COMPANY_ID = "demo";
/**
 * The tiers are trial, starter, team and growth. "enterprise" is not one of
 * them and silently resolved to the tier where portfolioDashboard is false,
 * which rendered an upgrade prompt where the screen should have been. scripts/
 * is outside the tsconfig include, so the bad literal was not a type error.
 */
const TIER = "growth" as const;

/* ── The records computePortfolio would have read ──────────────────────────
   Shaped exactly as PocketBase returns them, which means remembering that
   review_results is camelCase and decision_events is snake_case. Getting that
   backwards produces an empty portfolio rather than an error. */

interface Rec {
  id: string;
  [k: string]: unknown;
}

function records() {
  const docs: Rec[] = [];
  const results: Rec[] = [];
  const decisions: Rec[] = [];

  PORTFOLIO_CONTRACTS.forEach((c, i) => {
    const id = `doc${String(i).padStart(3, "0")}`;
    docs.push({
      id,
      company: COMPANY_ID,
      status: "COMPLETE",
      contractType: c.type,
      counterpartyName: c.cp,
      contractValue: c.value,
      currency: "GBP",
      // Enough of the portfolio signed for the "signed" count to read sensibly.
      outcome: c.daysAgo > 30 ? "SIGNED" : null,
    });

    c.decisions.forEach((d, j) => {
      results.push({
        id: `${id}r${j}`,
        document: id,
        clauseCategory: d.cat,
        ragStatus: d.rag,
        // Escalation is triggered by a Red clause, as it is in the pipeline.
        escalationRequired: d.rag === "RED",
      });
      decisions.push({
        id: `${id}d${j}`,
        company: COMPANY_ID,
        contract: id,
        clause_category: d.cat,
        human_action: d.action,
      });
    });
  });

  return { docs, results, decisions };
}

/**
 * Stands in for the PocketBase client.
 *
 * computePortfolio issues four reads and distinguishes two of them only by
 * their filter string, so this does the same: the escalation query is the one
 * whose filter mentions escalationRequired.
 */
function stubPocketBase() {
  const { docs, results, decisions } = records();
  const lists: Record<string, Rec[]> = {
    uploaded_documents: docs,
    review_results: results,
    decision_events: decisions,
  };

  (pb as unknown as { collection: (n: string) => unknown }).collection = (name: string) => ({
    getFullList: async (opts?: { filter?: string }) => {
      if (name === "review_results" && opts?.filter?.includes("escalationRequired")) {
        return results.filter((r) => r["escalationRequired"] === true);
      }
      return lists[name] ?? [];
    },
  });

  return { documents: docs.length, clauses: results.length };
}

/** The company the screen renders around. */
function company(brandId: BrandId) {
  return {
    id: COMPANY_ID,
    name: "Meridian Financial Technologies",
    sector: "Financial Services",
    jurisdiction: "England and Wales",
    role: "CUSTOMER",
    riskAppetite: "BALANCED",
    industry: "Financial Services",
    persona: "GENERAL_COUNSEL",
    // Drives the navigation and the export buttons through featuresFor().
    package: brandId === "business" ? "business" : "legal",
  };
}

async function fulfilApi(cdp: CDP, payload: unknown, brandId: BrandId) {
  await cdp.send("Fetch.enable", {
    patterns: [{ urlPattern: "*/api/*", requestStage: "Request" }],
  });

  const body = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64");

  const ws = (cdp as unknown as { ws: { on: (e: string, f: (b: Buffer) => void) => void } }).ws;
  ws.on("message", (raw: Buffer) => {
    const msg = JSON.parse(raw.toString()) as {
      method?: string;
      params?: { requestId: string; request: { url: string } };
    };
    if (msg.method !== "Fetch.requestPaused" || !msg.params) return;
    const { requestId, request } = msg.params;
    const url = new URL(request.url).pathname;

    const value =
      url === "/api/portfolio" ? payload :
      url === "/api/company" ? company(brandId) :
      /**
       * The route is behind a client-side guard that calls this and sends you
       * to /login on anything falsy, so an empty object here is not neutral:
       * it captured the sign-in page instead of the product.
       */
      url === "/api/auth/me" ? { userId: "demo-user", email: "demo@example.test" } :
      /**
       * The real resolver, not a hand-written object. Portfolio renders its
       * entire body behind flags.portfolioDashboard, so an empty flags map
       * captured the page heading above an empty column: everything a reader
       * would call "the screen" was gated off.
       */
      url === "/api/features"
        ? { tier: TIER, flags: getFeatureFlags(TIER), trialDaysRemaining: null, reviewsThisMonth: 12 }
        :
      url === "/api/health" ? { ok: true } :
      // Everything else the shell may poll for. An empty object satisfies the
      // rest; none of it paints anything on this screen.
      {};

    void cdp.send("Fetch.fulfillRequest", {
      requestId,
      responseCode: 200,
      responseHeaders: [{ name: "content-type", value: "application/json" }],
      body: body(value),
    });
  });
}

async function main() {
  const brand = BRANDS[BRAND];
  if (!brand) throw new Error(`Unknown brand "${BRAND}". Use "legal" or "business".`);

  if (!fs.existsSync(path.resolve(import.meta.dirname, "../dist/public/index.html"))) {
    throw new Error("No build. Run: npm run build");
  }

  const counts = stubPocketBase();
  const payload = await computePortfolio(COMPANY_ID);
  if (!payload) throw new Error("computePortfolio returned null: the stub produced no records");

  console.log(`seed      ${counts.documents} contracts, ${counts.clauses} clauses`);
  console.log(`computed  £${payload.totalValue.toLocaleString("en-GB")} total, ` +
    `${payload.totalRedResults} red, ${payload.escalationsOpen} escalations open`);

  const host = BRAND === "business" ? BUSINESS_HOST : "localhost";
  const session = await launchChrome(9620, WIDTH, HEIGHT);
  try {
    await session.cdp.send("Network.enable");
    await fulfilApi(session.cdp, payload, BRAND);
    await session.cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });

    for (const [file, scale] of [
      [brand.heroImage, 2],
      [brand.heroImage1440, 1],
    ] as const) {
      await session.cdp.send("Emulation.setDeviceMetricsOverride", {
        width: WIDTH,
        height: HEIGHT,
        deviceScaleFactor: scale,
        mobile: false,
      });
      await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}${ROUTE}` });
      await sleep(3000);
      await session.cdp.send("Runtime.evaluate", {
        expression: "document.fonts.ready",
        awaitPromise: true,
      });

      const painted = await session.cdp.send<{ result: { value: boolean } }>("Runtime.evaluate", {
        expression: `document.body.innerText.includes(${JSON.stringify(MARKER)})`,
        returnByValue: true,
      });
      const theme = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
        expression: "document.documentElement.className",
        returnByValue: true,
      });
      // Printed always, not only on failure: a capture of a login redirect or
      // an empty state looks like a successful run until somebody opens it.
      const sample = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
        expression: "JSON.stringify(location.pathname + ' | ' + document.body.innerText.slice(0,150))",
        returnByValue: true,
      });

      const name = path.basename(file);
      process.stdout.write(`${name.padEnd(38)} `);

      for (const quality of QUALITY_STEPS) {
        const shot = await session.cdp.send<{ data: string }>("Page.captureScreenshot", {
          format: "webp",
          quality,
          captureBeyondViewport: false,
        });
        const buf = Buffer.from(shot.data, "base64");
        const last = quality === QUALITY_STEPS[QUALITY_STEPS.length - 1];
        if (buf.byteLength <= MAX_BYTES || last) {
          fs.writeFileSync(path.join(OUT_DIR, name), buf);
          console.log(
            `${Math.round(buf.byteLength / 1024)} kB q${quality} ` +
            `${WIDTH * scale}x${HEIGHT * scale} ` +
            `${painted.result.value ? "OK" : "MARKER MISSING"} ` +
            `[${theme.result.value.split(" ")[0]}]`,
          );
          if (!painted.result.value) console.log(`    page: ${sample.result.value}`);
          break;
        }
      }
    }
  } finally {
    session.stop();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
