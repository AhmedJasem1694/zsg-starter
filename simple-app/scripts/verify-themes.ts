/**
 * What the theme unit tests cannot see.
 *
 * `client/src/themes/__tests__/themes.test.ts` reads the stylesheets as text.
 * That catches an asymmetric contract and an invalid literal, but a stylesheet
 * can be perfectly symmetric and still not reach the page: the class can be
 * missing from the served HTML, a declared family can resolve to a fallback
 * because nothing serves the file, and a variable can be declared in the file
 * yet compute to empty because something later in the cascade unsets it.
 *
 * So this asks a browser instead, on both hosts, and reports what actually
 * computed. Three things it is specifically looking for, each of which has
 * been wrong here at least once:
 *
 *   the theme class absent from the HTML as served, which leaves :root in
 *   charge and paints every brand in the default one;
 *
 *   --font-sans declared in one theme and not the other, which is how the
 *   whole Vidimus interface stayed in Satoshi while its headings were Fraunces;
 *
 *   a font fetched from fonts.gstatic.com at render time, which is a privacy
 *   leak and a render-blocking request to a third party.
 *
 * Usage, with a dev server already running on 3123:
 *
 *   BUSINESS_HOST=business.localhost PORT=3123 npx tsx server/index.ts &
 *   npx tsx scripts/verify-themes.ts
 *
 * *.localhost resolves to 127.0.0.1 in Chrome without touching /etc/hosts.
 * Note that Node's own resolver does not do this, which is why the host checks
 * in verify-login.ts connect by address and set Host by hand; here the
 * navigation happens inside Chrome, so the name is fine.
 */

import { launchChrome, sleep } from "./lib/cdp";

const PORT = Number(process.env.PORT ?? 3123);
const BUSINESS = process.env.BUSINESS_HOST ?? "business.localhost";

/** The variables a component would paint with nothing if they were missing. */
const CONTRACT = [
  "--font-sans",
  "--font-display",
  "--font-serif",
  "--font-mono",
  "--paper",
  "--text",
  "--muted",
  "--accent-ink",
  "--band-page",
  "--band-deep",
  "--cta-deep",
  "--primary-border",
  "--elevate-1",
  "--shadow-sm",
  "--sev-red-fg",
  "--sev-amber-fg",
  "--sev-green-fg",
];

const FONT_HOSTS = /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|cdn\.jsdelivr/;

interface Probe {
  themeClass: string;
  bodyFamily: string;
  headingFamily: string;
  empty: string[];
  families: string[];
  headingEl: string;
  varFontSans: string;
  varFontSerif: string;
  varFontDisplay: string;
}

async function probe(host: string, expectTheme: string) {
  const session = await launchChrome(9400 + Math.floor(Math.random() * 100), 1440, 900);
  const { cdp } = session;
  const thirdParty: string[] = [];

  try {
    await cdp.send("Network.enable");
    // Recorded rather than blocked: the question is whether the page asks, and
    // blocking the request would hide the answer behind a fallback font.
    const ws = (cdp as unknown as { ws: { on: (e: string, f: (b: Buffer) => void) => void } });
    ws.ws.on("message", (raw: Buffer) => {
      const msg = JSON.parse(raw.toString()) as { method?: string; params?: { request?: { url?: string } } };
      const url = msg.params?.request?.url;
      if (msg.method === "Network.requestWillBeSent" && url && FONT_HOSTS.test(url)) thirdParty.push(url);
    });

    await cdp.send("Page.navigate", { url: `http://${host}:${PORT}/` });
    await sleep(2500);
    // document.fonts.ready resolves once every face the page uses has settled,
    // which is the only point at which asking for a computed family is honest.
    await cdp.send("Runtime.evaluate", {
      expression: "document.fonts.ready",
      awaitPromise: true,
    });

    const expression = `(() => {
      const root = getComputedStyle(document.documentElement);
      const first = (s) => String(s).split(",")[0].replace(/["']/g, "").trim();
      const heading = document.querySelector("h1,h2");
      return JSON.stringify({
        themeClass: document.documentElement.className,
        bodyFamily: first(getComputedStyle(document.body).fontFamily),
        headingFamily: heading ? first(getComputedStyle(heading).fontFamily) : "(none)",
        headingEl: heading ? heading.tagName + "." + (heading.className || "(no class)") : "(none)",
        varFontSans: first(root.getPropertyValue("--font-sans")),
        varFontSerif: first(root.getPropertyValue("--font-serif")),
        varFontDisplay: first(root.getPropertyValue("--font-display")),
        empty: ${JSON.stringify(CONTRACT)}.filter((n) => !root.getPropertyValue(n).trim()),
        families: [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family))].sort(),
      });
    })()`;

    const res = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
      expression,
      returnByValue: true,
    });
    const out = JSON.parse(res.result.value) as Probe;

    const fail: string[] = [];
    // Lenis adds its own classes to <html>, so this is containment, not equality.
    if (!out.themeClass.split(/\s+/).includes(`theme-${expectTheme}`))
      fail.push(`theme class is "${out.themeClass}", expected to contain "theme-${expectTheme}"`);
    if (out.empty.length) fail.push(`computes to empty: ${out.empty.join(", ")}`);
    if (thirdParty.length) fail.push(`third-party font requests: ${thirdParty.join(", ")}`);

    return { host, expectTheme, ...out, thirdParty, fail };
  } finally {
    session.stop();
  }
}

/**
 * Dark mode, measured rather than assumed.
 *
 * tailwind.config.ts sets darkMode: ["class"], next-themes is a dependency,
 * and themes/vidimus.css carries an html.theme-vidimus.dark block of 43
 * variables. From that it looks implemented. It is not: no ThemeProvider is
 * mounted, nothing writes the class onto <html>, and there is no
 * prefers-color-scheme rule anywhere, so that block cannot be reached.
 *
 * Worse than unreachable is lopsided. zane.css has no .dark scope at all, so
 * the day somebody wires the class up, the business brand goes dark and the
 * legal brand stays exactly as it is while believing it did something. That
 * is the failure this reports: not "dark mode is off" but "dark mode is off
 * and turning it on would half-work".
 *
 * So this asks two questions of a real page: does anything set the class on
 * its own, and if the class is forced, how many of the contract's variables
 * actually change per brand.
 */
async function darkProbe(host: string, label: string) {
  const session = await launchChrome(9700 + Math.floor(Math.random() * 90), 1440, 900);
  try {
    await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}/` });
    await sleep(2200);

    const expression = `(() => {
      const root = document.documentElement;
      const read = () => Object.fromEntries(
        ${JSON.stringify(CONTRACT)}.map((n) => [n, getComputedStyle(root).getPropertyValue(n).trim()]));
      /**
       * Measured at <html> AND inside the application body, because those are
       * different answers. AppLayout puts .theme-light on <main>, and
       * "html.theme-vidimus .theme-light" has the same specificity as
       * "html.theme-vidimus.dark" while appearing later in the file, so it
       * wins. The root goes dark and the body it contains does not.
       */
      // Only present inside the application, which needs a session. The
      // consequence of .theme-light outranking .dark is asserted statically
      // in themes.test.ts instead, where no session is needed.
      const main = document.querySelector("main.theme-light");
      const readIn = (el) => Object.fromEntries(
        ${JSON.stringify(CONTRACT)}.map((n) => [n, getComputedStyle(el).getPropertyValue(n).trim()]));
      const before = read();
      const beforeMain = main ? readIn(main) : null;
      const setOnLoad = root.classList.contains("dark");
      root.classList.add("dark");
      const after = read();
      const afterMain = main ? readIn(main) : null;
      root.classList.toggle("dark", setOnLoad);
      const changed = Object.keys(before).filter((n) => before[n] !== after[n]);
      const changedInBody = beforeMain && afterMain
        ? Object.keys(beforeMain).filter((n) => beforeMain[n] !== afterMain[n])
        : [];
      return JSON.stringify({ setOnLoad, changed, changedInBody, hasMain: !!main });
    })()`;
    const r = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
      expression,
      returnByValue: true,
    });
    const { setOnLoad, changed, changedInBody, hasMain } = JSON.parse(r.result.value) as
      { setOnLoad: boolean; changed: string[]; changedInBody: string[]; hasMain: boolean };
    console.log(`  ${label.padEnd(9)} dark class on load: ${setOnLoad ? "yes" : "no"}`);
    console.log(`  ${"".padEnd(9)} at <html>, variables that move when forced: ${changed.length}`);
    if (hasMain) console.log(`  ${"".padEnd(9)} inside the application body: ${changedInBody.length}`);
    return { label, setOnLoad, changed: changed.length, changedInBody: changedInBody.length };
  } finally {
    session.stop();
  }
}

async function main() {
  const results = [
    await probe("localhost", "zane"),
    await probe(BUSINESS, "vidimus"),
  ];

  for (const r of results) {
    console.log(`\n── ${r.expectTheme} (${r.host}) ──`);
    console.log(`  theme class      ${r.themeClass}`);
    console.log(`  body             ${r.bodyFamily}`);
    console.log(`  heading          ${r.headingFamily}   on ${r.headingEl}`);
    console.log(`  --font-sans      ${r.varFontSans || "(EMPTY)"}`);
    console.log(`  --font-serif     ${r.varFontSerif || "(EMPTY)"}`);
    console.log(`  --font-display   ${r.varFontDisplay || "(EMPTY)"}`);
    console.log(`  faces loaded     ${r.families.join(", ") || "(none)"}`);
    console.log(`  third-party      ${r.thirdParty.length ? r.thirdParty.join(", ") : "none"}`);
    console.log(`  empty variables  ${r.empty.length ? r.empty.join(", ") : "none"}`);
  }

  // The brands must not agree on these, or the re-skin did not happen.
  const [legal, business] = results;
  const same: string[] = [];
  if (legal!.bodyFamily === business!.bodyFamily) same.push(`body (${legal!.bodyFamily})`);
  if (legal!.headingFamily === business!.headingFamily) same.push(`heading (${legal!.headingFamily})`);

  const failures = results.flatMap((r) => r.fail.map((f) => `${r.expectTheme}: ${f}`));
  if (same.length) failures.push(`both brands render the same ${same.join(" and ")}`);

  console.log("\n── dark mode ──");
  const dark = [await darkProbe("localhost", "zane"), await darkProbe(BUSINESS, "vidimus")];
  /**
   * Lopsided is reported, not failed. Nothing in the product can reach the
   * dark scope, so today it is a dormant trap rather than a defect, and a
   * check that always fails is a check nobody reads.
   *
   * Switching it on while it is lopsided IS the defect, so that fails.
   */
  const lopsided = dark.some((d) => d.changed > 0) && dark.some((d) => d.changed === 0);
  const live = dark.some((d) => d.setOnLoad);
  if (dark.every((d) => d.changed === 0)) {
    console.log("  neither brand defines a dark scope. Nothing to verify, and nothing broken.");
  } else if (lopsided) {
    const has = dark.filter((d) => d.changed > 0).map((d) => d.label).join(", ");
    const lacks = dark.filter((d) => d.changed === 0).map((d) => d.label).join(", ");
    const note = `${has} defines a dark scope and ${lacks} does not`;
    if (live) {
      failures.push(`dark mode is switched on and ${note}, so one brand goes dark and the other silently does not`);
    } else {
      console.log(`  NOTE  ${note}.`);
      console.log("        Nothing sets the class, so it is unreachable rather than broken.");
      console.log("        Wiring it up before the scopes match would change one brand only.");
    }
  }

  console.log("");
  if (failures.length === 0) {
    console.log("PASS  both brands resolve their own theme, fonts and contract");
    return;
  }
  for (const f of failures) console.log(`FAIL  ${f}`);
  process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
