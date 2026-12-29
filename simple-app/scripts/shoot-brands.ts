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
        /**
         * Reduced motion, so two runs of the same build produce the same
         * bytes.
         *
         * Waiting for the entrance animations to finish is not the same as
         * them not running: the legal homepage was reproducible neither
         * between builds nor between two runs of one build, with 1440-wide
         * captures varying by about 4KB, which made "the legal brand is
         * unchanged" impossible to check by comparison. The components read
         * useReducedMotion() and skip the animation, landing on exactly the
         * state the animation would have settled into, so this changes the
         * determinism and not the picture.
         */
        await cdp.send("Emulation.setEmulatedMedia", {
          features: [{ name: "prefers-reduced-motion", value: "reduce" }],
        });
        await cdp.send("Page.navigate", { url: base + "/" });
        await sleep(2500);

        /**
         * Fonts and images settle on their own schedule, and a shot taken
         * before they do is a shot of the fallback face or an empty slot.
         *
         * Raced against a timeout, because an image that never loads leaves
         * its promise pending forever and the capture hangs rather than
         * failing. A late image is a worse screenshot; a pending one is no
         * screenshot at all.
         */
        await cdp.send("Runtime.evaluate", {
          expression: `Promise.race([
            Promise.all([
              document.fonts.ready,
              ...[...document.images].filter(i => !i.complete)
                .map(i => new Promise(r => { i.onload = i.onerror = r })),
            ]),
            new Promise(r => setTimeout(r, 5000)),
          ])`,
          awaitPromise: true,
        });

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
