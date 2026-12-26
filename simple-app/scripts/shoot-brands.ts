/**
 * Screenshots both brands' homepages at two widths, from a running server.
 *
 * Written because the two homepages are now chosen by hostname, and that is
 * the one thing a screenshot of localhost cannot tell you: a wrong brand and a
 * right brand look identical at the URL bar. Each shot is taken against a real
 * Host, so what lands in the PNG is what that hostname serves.
 *
 * Needs a server already running and a hostname per brand. Locally the
 * *.localhost TLD resolves to 127.0.0.1 without touching /etc/hosts, so:
 *
 *   BASE=http://localhost:3123 BUSINESS=http://business.localhost:3123 \
 *     npx tsx scripts/shoot-brands.ts
 *
 * Throwaway verification tooling, not part of the build.
 */

import fs from "fs";
import path from "path";
import { launchChrome, sleep } from "./lib/cdp";

const LEGAL = process.env.BASE ?? "http://localhost:3123";
const BUSINESS = process.env.BUSINESS ?? "http://business.localhost:3123";
const OUT = process.env.OUT ?? "/tmp/brand-shots";

/** 375 is the narrow case the brief names; 1440 is the wide one. */
const WIDTHS: Array<[string, number, number]> = [
  ["375", 375, 900],
  ["1440", 1440, 1000],
];

const TARGETS: Array<[string, string]> = [
  ["legal", LEGAL],
  ["business", BUSINESS],
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const session = await launchChrome(9455, 1440, 1000);
  const { cdp } = session;
  try {
    await cdp.send("Page.enable");
    for (const [brand, base] of TARGETS) {
      for (const [label, width, height] of WIDTHS) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: width < 768,
        });
        await cdp.send("Page.navigate", { url: base + "/" });
        // The hero animates in on mount. Two seconds is past the longest
        // entrance delay, so the shot is of the settled page rather than of
        // an opacity-0 headline.
        await sleep(2500);

        const title = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: "document.title",
          returnByValue: true,
        });
        const h1 = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: "document.querySelector('h1')?.innerText ?? '(no h1)'",
          returnByValue: true,
        });
        const injected = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: "JSON.stringify(window.__BRAND__ ?? null)",
          returnByValue: true,
        });

        const shot = await cdp.send<{ data: string }>("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });
        const file = path.join(OUT, `${brand}-${label}.png`);
        fs.writeFileSync(file, Buffer.from(shot.data, "base64"));

        const brandJson = JSON.parse(injected.result.value || "null") as { id?: string } | null;
        console.log(`${brand.padEnd(9)} ${label.padEnd(5)} ${path.basename(file)}`);
        console.log(`  window.__BRAND__.id : ${brandJson?.id ?? "(absent)"}`);
        console.log(`  document.title      : ${title.result.value}`);
        console.log(`  first h1           : ${h1.result.value.replace(/\s+/g, " ").slice(0, 90)}`);
      }
    }
  } finally {
    await cdp.send("Emulation.clearDeviceMetricsOverride").catch(() => {});
    session.stop();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Failed:", (err as Error)?.message ?? err);
    process.exit(1);
  });
