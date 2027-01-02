/**
 * Accessibility audit of both brands' public pages.
 *
 * This is not Lighthouse. It is the subset of Lighthouse's accessibility
 * category that can be checked without adding a fifty-megabyte dev dependency,
 * which is most of it: Lighthouse's accessibility score is almost entirely
 * axe-core rules, and the ones that matter here are structural and checkable
 * directly. What it does not give you is a number out of a hundred.
 *
 * Contrast is deliberately absent. It is checked at the source instead, in
 * client/src/themes/__tests__/themes.test.ts, against the declared tokens
 * rather than against rendered pixels, so it fails in CI rather than only when
 * somebody remembers to run a browser.
 *
 *   npm run build
 *   BUSINESS_HOST=business.localhost npx tsx scripts/serve-built.ts &
 *   npx tsx scripts/audit-a11y.ts
 */

import { launchChrome, sleep } from "./lib/cdp";

const PORT = Number(process.env.PORT ?? 3123);
const BUSINESS = process.env.BUSINESS_HOST ?? "business.localhost";
const PATHS = ["/", "/security", "/privacy", "/terms"];

interface Finding {
  rule: string;
  detail: string;
}

/**
 * Runs in the page. Each check mirrors a named axe rule, and returns the
 * offending elements rather than a count, because a count tells you a page is
 * wrong without telling you where.
 */
const AUDIT = `(() => {
  const out = [];
  const add = (rule, detail) => out.push({ rule, detail });
  const brief = (el) => {
    const id = el.id ? "#" + el.id : "";
    const cls = typeof el.className === "string" && el.className
      ? "." + el.className.trim().split(/\\s+/).slice(0, 2).join(".")
      : "";
    return (el.tagName.toLowerCase() + id + cls).slice(0, 70);
  };
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const name = (el) =>
    (el.getAttribute("aria-label") ||
      (el.getAttribute("aria-labelledby") &&
        document.getElementById(el.getAttribute("aria-labelledby"))?.innerText) ||
      el.innerText ||
      el.title ||
      (el.querySelector("img[alt]")?.getAttribute("alt")) ||
      (el.querySelector("svg title")?.textContent) ||
      "").trim();

  // html-has-lang
  if (!document.documentElement.getAttribute("lang")) add("html-has-lang", "<html> has no lang");

  // document-title
  if (!document.title.trim()) add("document-title", "no <title>");

  // image-alt
  for (const img of document.images) {
    if (!img.hasAttribute("alt")) add("image-alt", brief(img) + " src=" + img.getAttribute("src"));
  }

  // link-name and button-name
  for (const el of document.querySelectorAll("a[href]")) {
    if (visible(el) && !name(el)) add("link-name", brief(el) + " href=" + el.getAttribute("href"));
  }
  for (const el of document.querySelectorAll("button, [role=button]")) {
    if (visible(el) && !name(el)) add("button-name", brief(el));
  }

  // label — every control needs an accessible name
  for (const el of document.querySelectorAll("input, select, textarea")) {
    if (el.type === "hidden" || !visible(el)) continue;
    const labelled =
      el.labels?.length ||
      el.getAttribute("aria-label") ||
      el.getAttribute("aria-labelledby") ||
      el.getAttribute("title");
    if (!labelled) add("label", brief(el) + " type=" + (el.type || ""));
  }

  // heading-order — no skipped level on the way down
  const levels = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
    .filter(visible)
    .map((h) => ({ n: Number(h.tagName[1]), text: h.innerText.trim().slice(0, 40) }));
  for (let i = 1; i < levels.length; i++) {
    if (levels[i].n > levels[i - 1].n + 1) {
      add("heading-order", "h" + levels[i - 1].n + " -> h" + levels[i].n + " at \\"" + levels[i].text + "\\"");
    }
  }
  const h1s = document.querySelectorAll("h1");
  if (h1s.length === 0) add("page-has-heading-one", "no h1");
  if (h1s.length > 1) add("page-has-heading-one", h1s.length + " h1 elements");

  // landmark-one-main and region
  const mains = document.querySelectorAll("main, [role=main]");
  if (mains.length !== 1) add("landmark-one-main", mains.length + " main landmarks");

  // duplicate-id
  const ids = {};
  for (const el of document.querySelectorAll("[id]")) {
    ids[el.id] = (ids[el.id] || 0) + 1;
  }
  for (const [id, n] of Object.entries(ids)) if (n > 1) add("duplicate-id", "#" + id + " x" + n);

  // aria-allowed-role / aria-valid-attr-value, cheap version
  for (const el of document.querySelectorAll("[aria-labelledby]")) {
    for (const ref of el.getAttribute("aria-labelledby").split(/\\s+/)) {
      if (ref && !document.getElementById(ref)) add("aria-valid-attr-value", brief(el) + " -> missing #" + ref);
    }
  }

  // target-size, WCAG 2.2 AA: 24x24 CSS px for pointer targets
  for (const el of document.querySelectorAll("a[href], button")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    // Inline links in a paragraph are exempt.
    if (el.closest("p, li") && el.tagName === "A") continue;
    if (r.width < 24 || r.height < 24) {
      // The link's own words, because a class list says which component and
      // its text says which link inside it, and the fix needs both.
      const name = (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\\s+/g, " ").slice(0, 34);
      add("target-size", Math.round(r.width) + "x" + Math.round(r.height) + "  " +
        JSON.stringify(name) + "  " + brief(el));
    }
  }

  // meta-viewport must not block zoom
  const vp = document.querySelector('meta[name=viewport]')?.getAttribute("content") || "";
  if (/user-scalable\\s*=\\s*no/.test(vp) || /maximum-scale\\s*=\\s*1/.test(vp)) {
    add("meta-viewport", vp);
  }

  return JSON.stringify(out);
})()`;

async function audit(host: string, label: string) {
  const session = await launchChrome(9600 + Math.floor(Math.random() * 90), 1440, 900);
  const results: Array<{ path: string; findings: Finding[] }> = [];
  try {
    for (const p of PATHS) {
      await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}${p}` });
      await sleep(2200);
      const r = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
        expression: AUDIT,
        returnByValue: true,
      });
      results.push({ path: p, findings: JSON.parse(r.result.value) as Finding[] });
    }
  } finally {
    session.stop();
  }

  const total = results.reduce((n, r) => n + r.findings.length, 0);
  console.log(`\n══ ${label} (${host}) — ${total} finding${total === 1 ? "" : "s"} ══`);
  for (const { path: p, findings } of results) {
    if (findings.length === 0) {
      console.log(`  ${p.padEnd(10)} clean`);
      continue;
    }
    console.log(`  ${p}`);
    const byRule = new Map<string, string[]>();
    for (const f of findings) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f.detail]);
    for (const [rule, details] of byRule) {
      console.log(`    ${rule} (${details.length})`);
      // Six by default so a gate run stays readable, all of them on request.
      // The header above says a count tells you a page is wrong without telling
      // you where, and a truncated list does the same thing more quietly.
      const cap = process.env.A11Y_FULL ? details.length : 6;
      for (const d of details.slice(0, cap)) console.log(`      ${d}`);
      if (details.length > cap) console.log(`      ... and ${details.length - cap} more (A11Y_FULL=1 for all)`);
    }
  }
  return total;
}

async function main() {
  const legal = await audit("localhost", "Zane");
  const business = await audit(BUSINESS, "Vidimus");
  console.log("");
  if (legal + business === 0) console.log("PASS  no findings on either brand");
  else console.log(`${legal + business} finding(s) total: ${legal} legal, ${business} business`);
  process.exitCode = legal + business === 0 ? 0 : 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
