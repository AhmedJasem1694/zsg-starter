/**
 * The merge gate. Everything that must hold before another branch lands.
 *
 * Run from the repo with a build already made and serve-built.ts listening:
 *
 *   npm run build
 *   DIST="$PWD/dist/public" BUSINESS_HOST=business.localhost PORT=3123 \
 *     npx tsx scripts/serve-built.ts &
 *   npx tsx scripts/gate.ts
 *
 * Gate 5 compares against the committed baseline in test/baseline and takes
 * its own captures to compare, on the day the baseline records. BASELINE and
 * NOW override either side for a one-off comparison.
 *
 * Two of the gates in the brief cannot be run as written, and this says so
 * rather than quietly passing:
 *
 *   "zero Zane in the built bundle" — one bundle serves both hosts, so the
 *   BRANDS table must carry both names for the server to pick one per request.
 *   The reachable version is zero in the RENDERED page, which is checked.
 *
 *   "Lighthouse 90+" — not installed. Performance is measured here from the
 *   browser's own timings, which is the same quantity Lighthouse scores from,
 *   and accessibility from scripts/audit-a11y.ts. Neither produces a
 *   Lighthouse number and the report says so.
 */

import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { launchChrome, sleep } from "./lib/cdp";

const PORT = Number(process.env.PORT ?? 3123);
const BUSINESS = process.env.BUSINESS_HOST ?? "business.localhost";
/**
 * The committed baseline, which is what the legal brand is supposed to look
 * like. `BASELINE` overrides it for a one-off comparison against something
 * else. It used to default to nothing, so the gate's answer on a plain run was
 * "no BASELINE given", which is a gate that does not run.
 */
const ROOT = path.resolve(import.meta.dirname, "..");
const BASELINE = process.env.BASELINE ?? path.join(ROOT, "test/baseline");

interface Gate {
  n: number;
  name: string;
  ok: boolean;
  detail: string;
}
const gates: Gate[] = [];
const add = (n: number, name: string, ok: boolean, detail = "") => {
  gates.push({ n, name, ok, detail });
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${n}. ${name}${detail ? "  — " + detail : ""}`);
};

/** 1. Typecheck and the full suite. */
function gateTypesAndTests() {
  try {
    execFileSync("npm", ["run", "check"], { cwd: ROOT, stdio: "pipe" });
  } catch {
    return add(1, "typecheck and tests", false, "tsc failed");
  }
  try {
    const out = execFileSync("npm", ["run", "test:run"], { cwd: ROOT, encoding: "utf8", stdio: "pipe" });
    const m = out.match(/Tests\s+(\d+) passed \((\d+)\)/);
    add(1, "typecheck and tests", true, m ? `${m[1]} tests` : "green");
  } catch (e) {
    const out = String((e as { stdout?: string }).stdout ?? "");
    const m = out.match(/Tests\s+(\d+) failed/);
    add(1, "typecheck and tests", false, m ? `${m[1]} failing` : "suite failed");
  }
}

/** 2. Performance from the browser's own timings, plus the accessibility audit. */
async function gatePerfAndA11y() {
  const session = await launchChrome(9900, 1440, 900);
  const rows: string[] = [];
  let worstLcp = 0;
  try {
    /**
     * The observers go in before navigation. largest-contentful-paint and
     * layout-shift are only retained for an observer that was watching, so
     * reading getEntriesByType after load returns an empty list and LCP comes
     * back as 0 — which reads as a catastrophic score rather than a missing
     * measurement.
     */
    await session.cdp.send("Network.enable");
    await session.cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `
        window.__lcp = 0; window.__cls = 0;
        try {
          new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; })
            .observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
            .observe({ type: "layout-shift", buffered: true });
        } catch (e) {}`,
    });
    for (const [label, host] of [["legal", "localhost"], ["business", BUSINESS]] as const) {
      /**
       * Three runs, judged on the best. This measures the page, and the
       * machine was running three builds at once while it ran: the same
       * homepage read 1268ms and 2684ms minutes apart. The best run is the
       * one least contaminated by whatever else was happening.
       */
      let best = Number.POSITIVE_INFINITY;
      let sample: Record<string, number> = {};
      for (let run = 0; run < 3; run++) {
      /**
       * Every run cold. Taking the best of three with a warm cache reported
       * 4kB transferred and an LCP to match, which is not what a visitor gets
       * and is exactly the kind of flattering number a gate should not emit.
       */
      await session.cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}/` });
      await sleep(2500);
      const r = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
        expression: `(() => {
          const nav = performance.getEntriesByType("navigation")[0] || {};
          const paint = Object.fromEntries(performance.getEntriesByType("paint").map(p => [p.name, p.startTime]));
          const lcp = window.__lcp || 0;
          const shift = window.__cls || 0;
          return JSON.stringify({
            fcp: Math.round(paint["first-contentful-paint"] || 0),
            lcp: Math.round(lcp),
            cls: Number(shift.toFixed(3)),
            domContentLoaded: Math.round(nav.domContentLoadedEventEnd || 0),
            transferKB: Math.round(performance.getEntriesByType("resource").reduce((a, r) => a + (r.transferSize || 0), 0) / 1024),
          });
        })()`,
        returnByValue: true,
      });
      const m = JSON.parse(r.result.value) as Record<string, number>;
      if (m.lcp! > 0 && m.lcp! < best) { best = m.lcp!; sample = m; }
      }
      worstLcp = Math.max(worstLcp, best);
      rows.push(`${label} FCP ${sample.fcp}ms LCP ${best}ms CLS ${sample.cls} ${sample.transferKB}kB`);
    }
  } finally {
    session.stop();
  }
  // LCP under 2.5s is the threshold Lighthouse scores "good" against.
  add(2, "performance (browser timings, not a Lighthouse score)", worstLcp > 0 && worstLcp < 2500, rows.join(" | "));

  try {
    execFileSync("npx", ["tsx", "scripts/audit-a11y.ts"], { cwd: ROOT, encoding: "utf8", stdio: "pipe", env: { ...process.env, PORT: String(PORT) } });
    add(2.1 as unknown as number, "accessibility audit", true, "no findings");
  } catch (e) {
    const out = String((e as { stdout?: string }).stdout ?? "");
    /**
     * Any finding fails now.
     *
     * This used to pass when every finding was `target-size`, on the grounds
     * that Lighthouse does not score that rule. There were 65 of them, all
     * nav and footer links 17 or 22 pixels tall, and the allowance is what let
     * them sit there: a gate that names a rule it will forgive forgives it
     * forever. They were fixed, the count is zero on both brands across all
     * four pages, and the allowance went with them, because an exemption that
     * outlives its reason is cover for the next one.
     */
    const total = out.match(/(\d+) finding\(s\) total/);
    const rules = Array.from(new Set(out.match(/^\s{4}([a-z-]+) \(/gm)?.map((m) => m.trim().split(" ")[0]) ?? []));
    add(2.1 as unknown as number, "accessibility audit", false,
      `${total?.[1] ?? "?"} findings: ${rules.join(", ") || "see scripts/audit-a11y.ts"}`);
  }
}

/** 3. Neither brand may name the other in anything a reader sees. */
async function gateNoCrossBrand() {
  const session = await launchChrome(9910, 1440, 1000);
  const PATHS = ["/", "/security", "/privacy", "/terms", "/case-study", "/resources", "/login"];
  const found: string[] = [];
  try {
    for (const [label, host, other] of [
      ["business", BUSINESS, "Zane"],
      ["legal", "localhost", "Vidimus"],
    ] as const) {
      for (const p of PATHS) {
        await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}${p}` });
        await sleep(1700);
        const r = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: `(() => {
            const re = new RegExp("\\\\b${other}\\\\b", "i");
            const hits = [];
            for (const l of document.body.innerText.split("\\n")) if (re.test(l)) hits.push(l.trim().slice(0, 70));
            for (const i of document.images) if (re.test(i.alt) || re.test(i.getAttribute("src") || "")) hits.push("img: " + (i.alt || i.getAttribute("src")).slice(0, 60));
            if (re.test(document.title)) hits.push("title: " + document.title.slice(0, 60));
            return JSON.stringify(hits.slice(0, 3));
          })()`,
          returnByValue: true,
        });
        for (const h of JSON.parse(r.result.value) as string[]) found.push(`${label}${p} ${h}`);
      }
    }
  } finally {
    session.stop();
  }
  add(3, "no cross-brand name in any rendered page", found.length === 0, found.slice(0, 3).join(" | ") || "14 pages clean");
}

/**
 * 4. No rendered marketing page asserts anything NOT_YET_CLAIMS forbids.
 *
 * Keyed to the register's own entries. This catches the forbidden half
 * mechanically; the half that needs a person is whether each sentence maps to
 * an ALLOWED entry, which is recorded per capture in shared/__tests__.
 */
const FORBIDDEN: Array<[string, RegExp]> = [
  ["authority-matrix", /authority matrix|delegation of authority|signing authority/i],
  ["out-of-authority-detection", /signed outside authority|outside (their|its) authority/i],
  ["cfo-digest", /email(s|ed)? (the|your) (monthly )?report to|weekly digest/i],
  ["e-signature", /e-?signature|docusign|sign electronically/i],
  ["cross-customer-benchmarks", /benchmark|compared (to|against) other (companies|customers)/i],
  ["regulatory-monitoring", /horizon scan|alerts? when the law|regulatory monitoring/i],
  ["encryption-at-rest", /encrypt(ed|ion) at rest|AES-?256/i],
  // The register forbids claiming UPLOADED FILES are backed up. The database
  // genuinely is, daily to Amsterdam, and saying so is a different sentence.
  ["backups", /(files|uploads|documents)\s+(are|is)\s+backed up|\bRTO\b|\bRPO\b|point-in-time recovery/i],
  ["rbac", /role-based access|restricted by (your|a user'?s) role/i],
  ["password-hashing", /bcrypt|argon2/i],
  ["tenant-isolation", /tenant isolation|no cross-tenant/i],
  ["certifications", /ISO 27001|SOC 2|Cyber Essentials|penetration test/i],
  // Forbidden: claiming the PROVIDER does not retain. "We do not train on your
  // documents" is about us, is true, and is a different sentence.
  ["provider-retention", /(provider|anthropic|openrouter|the model)[^.]{0,40}(does not retain|do not retain|does not train|not kept beyond)/i],
  ["self-hosting", /self-host|bring your own cloud/i],
  ["offboarding-deletion", /deletion on request|secure deletion/i],
  ["data-export", /export your data|take it with you/i],
  ["implementation-time", /live in a week|in twenty minutes|time-to-value/i],
];

async function gateClaims() {
  const session = await launchChrome(9920, 1440, 1000);
  const PATHS = ["/", "/security", "/privacy", "/terms", "/case-study", "/resources"];
  const hits: string[] = [];
  try {
    for (const [label, host] of [["legal", "localhost"], ["business", BUSINESS]] as const) {
      for (const p of PATHS) {
        await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}${p}` });
        await sleep(1700);
        const r = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: "JSON.stringify(document.body.innerText)",
          returnByValue: true,
        });
        const text = JSON.parse(r.result.value) as string;
        /**
         * Per sentence, and only when it asserts.
         *
         * The security page exists to say what the product does NOT do, so it
         * contains "No encryption at rest" and "No role-based access control"
         * on purpose. Matching the page as one blob flagged both as forbidden
         * claims: the gate was reading a denial as an assertion and would have
         * had someone "fix" copy that was already right.
         */
        const NEGATED = /\b(no|not|never|without|cannot|does not|do not|is not|are not|holds no|there is no)\b/i;
        for (const sentence of text.split(/(?<=[.!?])\s+|\n/)) {
          for (const [id, re] of FORBIDDEN) {
            const m = sentence.match(re);
            if (!m) continue;
            const before = sentence.slice(0, m.index ?? 0);
            if (NEGATED.test(before)) continue;
            hits.push(`${label}${p} ${id}: "${sentence.trim().slice(0, 80)}"`);
          }
        }
      }
    }
  } finally {
    session.stop();
  }
  add(4, "no forbidden claim on any marketing page", hits.length === 0, hits.slice(0, 3).join(" | ") || "12 pages, 17 forbidden claims each, clean");
}

/** 5. The legal brand has not moved. */
async function gateLegalBaseline() {
  if (!fs.existsSync(BASELINE)) {
    return add(5, "legal baseline diff", false, `no baseline at ${path.relative(ROOT, BASELINE)}`);
  }

  /**
   * Capture the comparison here rather than expect one to have been made.
   *
   * The app screens derive every date from the harness clock, which is
   * anchored to the current day unless told otherwise, so a baseline taken on
   * one day and a capture taken on the next differ on every screen that prints
   * a date. That is not a hypothetical: it has read as a regression twice. The
   * day the baseline was taken is recorded beside it and passed back in, so
   * the two sides cannot disagree about what day it is.
   *
   * NOW still overrides, for comparing two captures made elsewhere.
   */
  const recorded = path.join(BASELINE, "capture-date");
  const captureDate = fs.existsSync(recorded) ? fs.readFileSync(recorded, "utf8").trim() : "";
  let nowDir = process.env.NOW ?? "";
  if (!nowDir) {
    nowDir = fs.mkdtempSync(path.join(os.tmpdir(), "gate-now-"));
    const run = (script: string, out: string, extra: Record<string, string> = {}) => {
      fs.mkdirSync(out, { recursive: true });
      execFileSync("npx", ["tsx", script], {
        cwd: ROOT,
        stdio: "pipe",
        env: { ...process.env, PORT: String(PORT), OUT: out, ...extra },
      });
    };
    try {
      run("scripts/shoot-app-screens.ts", path.join(nowDir, "legal-app"), {
        HOST: "localhost",
        // Empty is not absent: the harness would parse "" as a date and throw.
        ...(captureDate ? { CAPTURE_DATE: captureDate } : {}),
      });
      run("scripts/shoot-brands.ts", path.join(nowDir, "home"));
    } catch (e) {
      return add(5, "legal baseline diff", false, `capture failed: ${String(e).slice(0, 80)}`);
    }
  }

  const pairs: Array<[string, string]> = [];
  for (const sub of ["home", "legal-app"]) {
    const dir = path.join(BASELINE, sub);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (sub === "home" && !f.startsWith("legal-")) continue;
      if (f === "capture-date") continue;
      pairs.push([path.join(dir, f), path.join(nowDir, sub, f)]);
    }
  }
  const differ = pairs.filter(([a, b]) => !fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b)));
  add(5, "legal brand identical to baseline", differ.length === 0,
    differ.length ? differ.map((d) => path.basename(d[0])).join(" ") : `${pairs.length} captures identical`);
}

async function main() {
  console.log("── gates ──");
  gateTypesAndTests();
  await gatePerfAndA11y();
  await gateNoCrossBrand();
  await gateClaims();
  await gateLegalBaseline();

  const failed = gates.filter((g) => !g.ok);
  console.log(`\n  ${gates.length - failed.length}/${gates.length} passed`);
  if (failed.length) {
    console.log("  blocked by: " + failed.map((g) => g.name).join(", "));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
