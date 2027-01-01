/**
 * Does the dark scope actually reach the application body?
 *
 * The unit tests read the stylesheets as text and can prove the selector says
 * the right thing. They cannot prove the cascade agrees: the last time this was
 * looked at, both brands' rules were valid, symmetric and correctly spelled, and
 * forcing the class in a browser still left the page rendering light, because
 * `html.theme-* .theme-light` and `html.theme-*.dark` are both (0,2,1) and the
 * light canvas came later in the file.
 *
 * So this asks a browser. It loads an application screen on each host, reads
 * what `main.theme-light` computes with the class off, adds `dark` to <html>,
 * and reads it again. A brand whose canvas does not move has a dark scope that
 * cannot reach the body, whatever the stylesheet says.
 *
 * Nothing in the product writes that class. This forces it, which is the only
 * way to see the state from outside.
 *
 *   npm run build
 *   BUSINESS_HOST=business.localhost PORT=3199 npx tsx scripts/serve-built.ts &
 *   PORT=3199 npx tsx scripts/verify-dark.ts
 */

import { launchChrome, sleep } from "./lib/cdp";

const PORT = Number(process.env.PORT ?? 3123);
const BUSINESS = process.env.BUSINESS_HOST ?? "business.localhost";

/**
 * Read from <main class="theme-light">, because that is the element AppLayout
 * puts the light canvas on and the one the dark scope could not reach.
 *
 * serve-built.ts serves the client with no API behind it, so an application
 * route does not render its own <main>. One is added instead: the cascade
 * question is about a .theme-light element descending from <html>, and an
 * element appended here is that element in every way the selector can see.
 */
const PROBE = `(() => {
  let main = document.querySelector('main.theme-light');
  if (!main) {
    main = document.createElement('main');
    main.className = 'theme-light';
    main.setAttribute('data-probe', '');
    document.body.appendChild(main);
  }
  const s = getComputedStyle(main);
  const v = (n) => s.getPropertyValue(n).trim();
  return JSON.stringify({
    selector: main.tagName.toLowerCase() + '.' + [...main.classList].join('.'),
    background: s.backgroundColor,
    paper: v('--paper'),
    surfaceCard: v('--surface-card'),
    line: v('--line'),
    text: v('--text'),
    severityRed: v('--sev-red-fg'),
    accentInk: v('--accent-ink'),
    accentInkRgb: v('--accent-ink-rgb'),
  });
})()`;

async function read(host: string) {
  const session = await launchChrome(9600 + Math.floor(Math.random() * 90), 1440, 900);
  try {
    await session.cdp.send("Page.enable");
    await session.cdp.send("Page.navigate", { url: `http://${host}:${PORT}/app/dashboard` });
    await sleep(2500);
    const off = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
      expression: PROBE,
      returnByValue: true,
    });
    await session.cdp.send("Runtime.evaluate", {
      expression: "document.documentElement.classList.add('dark')",
    });
    await sleep(300);
    const on = await session.cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
      expression: PROBE,
      returnByValue: true,
    });
    return {
      off: JSON.parse(off.result.value) as Record<string, string>,
      on: JSON.parse(on.result.value) as Record<string, string>,
    };
  } finally {
    session.stop();
  }
}

async function main() {
  let failed = false;
  for (const [brand, host] of [["legal", "localhost"], ["business", BUSINESS]] as const) {
    const { off, on } = await read(host);
    const moved = Object.keys(off).filter((k) => k !== "selector" && off[k] !== on[k]);
    console.log(`\n${brand}  (${host})  ${off.selector}`);
    for (const key of Object.keys(off)) {
      if (key === "selector") continue;
      const mark = off[key] === on[key] ? "   " : " > ";
      console.log(`  ${key.padEnd(14)} ${String(off[key]).padEnd(26)}${mark}${on[key]}`);
    }
    if (moved.length === 0) {
      console.log("  FAIL: nothing moved. The dark scope does not reach this element.");
      failed = true;
    } else {
      console.log(`  ${moved.length} of ${Object.keys(off).length - 1} moved.`);
    }
  }
  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error("Failed:", (err as Error)?.message ?? err);
  process.exit(1);
});
