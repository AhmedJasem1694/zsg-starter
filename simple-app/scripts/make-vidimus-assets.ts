/**
 * Every Vidimus brand asset, from the one V in make-vidimus-mark.ts.
 *
 * Marks, wordmarks, favicons and the share card all come out of the same
 * generated outline, so none of them can drift from the others: there is no
 * second copy of the letter to forget to update.
 *
 * ── The wordmark ──────────────────────────────────────────────────────────
 *
 * A written V and six typeset letters, and the join between them is the whole
 * idea. The V is a hand; "idimus" is Fraunces, upright, tracking -0.02em. The
 * contrast is deliberate, so the two are aligned on the one thing they share
 * and left alone everywhere else: a common baseline. The V's point overshoots
 * it, as a pen point does, and the letters sit on it.
 *
 * ── Why these render through a browser ────────────────────────────────────
 *
 * "idimus" has to be set in Fraunces, and an SVG that names a font is at the
 * mercy of whatever opens it. The raster assets are rendered in Chrome with
 * the font embedded as a data URI, so the file is self-contained and the
 * letters are the right ones everywhere. The SVG wordmark still names the
 * family, for use inside the application where the face is already served.
 */

import fs from "fs";
import path from "path";
import { markPath, faviconSvg, markSvg, baselineIn, contrast, VARIANTS, type Variant } from "./make-vidimus-mark";
import { launchChrome, renderHtmlToPng, type CDP } from "./lib/cdp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "client/public/brand");
const SHEETS = path.join(OUT, "review");

/** Vidimus's grounds and inks, from themes/vidimus.css. */
const G = {
  light: { bg: "#EFE6D6", paper: "#FBF7F0", ink: "#0F2E2A", text: "#2A231C" },
  dark: { bg: "#3A3027", paper: "#2F271F", ink: "#4F8F7A", text: "#EFE6D6" },
};
/**
 * The favicon always uses the plain V, whichever variant the wordmark takes.
 *
 * The square favicon box is sized to the letter's widest dimension, so a
 * flourish does not add to the mark, it shrinks it: at 16 pixels the long
 * variant renders a visibly smaller and lighter V inside the same box than
 * the plain one does. A flourish is a thing to read at 512, not at 16.
 */
const FAVICON_VARIANT: Variant = "none";

/**
 * Set in a synthesised oblique, not in Fraunces Italic.
 *
 * Only the upright variable file is self-hosted, and it carries no ital axis:
 * rendering the same string with and without `font-variation-settings:'ital' 1`
 * gives byte-identical metrics, so `font-style: italic` is a shear applied by
 * the browser. Fraunces' real italic has different letterforms, so this is a
 * near miss rather than the thing asked for, and closing it means serving a
 * second font file.
 */
const TAGLINE = "Seen. Approved. On record.";

const fontUri = () =>
  "data:font/woff2;base64," +
  fs.readFileSync(path.join(ROOT, "client/public/fonts/Fraunces-Variable.woff2")).toString("base64");

const FACE = (uri: string) => `@font-face{font-family:'Fraunces';src:url('${uri}') format('woff2-variations');font-weight:100 900;font-style:normal;font-display:block}
@font-face{font-family:'FrauncesI';src:url('${uri}') format('woff2-variations');font-weight:100 900;font-style:normal;font-display:block}`;

/* ── Wordmark ─────────────────────────────────────────────────────────── */

const GAP = 26;
const TYPE_SIZE = 94;
/**
 * The advance of "idimus" in Fraunces at TYPE_SIZE, measured in a browser with
 * the real face rather than estimated: 240.6 units, with the tracking applied.
 *
 * Estimated, it was 232, and an SVG clips to its viewport, so the right half
 * of the final s was cut off at every size. That is the second time the same
 * guess has cost the same letter, which is why the number is now measured and
 * the measurement is written down. Seven units of margin cover the side
 * bearing and a fallback face setting slightly wider.
 */
const WORD_W = 248;

export function wordmarkSvg(variant: Variant, ground: "light" | "dark", px?: number): string {
  const { d, box } = markPath(variant);
  const base = box.y + baselineIn(variant);
  const w = box.w + GAP + WORD_W;
  const dim = px ? ` width="${Math.round((px * w) / box.h)}" height="${px}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${dim} viewBox="${box.x} ${box.y} ${w} ${box.h}" role="img" aria-label="Vidimus">
  <path d="${d}" fill="${G[ground].ink}" fill-rule="nonzero"/>
  <text x="${box.x + box.w + GAP}" y="${base}" fill="${G[ground].text}"
    style="font-family:'Fraunces',Georgia,serif;font-size:${TYPE_SIZE}px;font-weight:500;letter-spacing:-0.02em">idimus</text>
</svg>`;
}

/* ── Review sheets ────────────────────────────────────────────────────── */

const label = (t: string, c: string) =>
  `<div style="font:600 10px -apple-system;letter-spacing:.12em;text-transform:uppercase;color:${c};margin-top:10px">${t}</div>`;

function page(body: string, bg: string, uri: string): string {
  return `<style>${FACE(uri)}</style><body style="margin:0;background:${bg};padding:30px;font-family:-apple-system,sans-serif">${body}</body>`;
}

async function sheet(cdp: CDP, file: string, body: string, bg: string, uri: string, w: number, h: number, scale: number) {
  await renderHtmlToPng(cdp, page(body, bg, uri), path.join(SHEETS, file), w, h, scale);
}

async function main() {
  fs.mkdirSync(SHEETS, { recursive: true });
  const uri = fontUri();
  const c = contrast();

  // ── Asset files ──
  for (const v of VARIANTS) {
    for (const g of ["light", "dark"] as const) {
      fs.writeFileSync(path.join(OUT, `wordmark-${v}-${g}.svg`), wordmarkSvg(v, g));
      fs.writeFileSync(path.join(OUT, `v-${v}-${g}.svg`), markSvg(v, g));
      fs.writeFileSync(path.join(OUT, `favicon-${v}-${g}.svg`), faviconSvg(v, g));
    }
  }

  const session = await launchChrome(9780, 1400, 900);
  const { cdp } = session;
  try {
    for (const g of ["light", "dark"] as const) {
     for (const scale of [1, 2]) {
      const C = G[g];

      // 1. The three variants, large. The calligraphy end of the range.
      await sheet(cdp, `marks-${g}-${scale}x.png`,
        `<div style="display:flex;gap:40px;align-items:flex-end;justify-content:center">${
          VARIANTS.map((v) => `<div style="text-align:center">
            <div style="height:260px;display:flex;align-items:flex-end;justify-content:center">${
              markSvg(v, g).replace("<svg ", '<svg style="height:240px;width:auto" ')}</div>
            ${label(v, C.text)}</div>`).join("")
        }</div>`, C.bg, uri, 1300, 360, scale);

      // 2. Wordmarks at the three delivered sizes.
      await sheet(cdp, `wordmarks-${g}-${scale}x.png`,
        VARIANTS.map((v) => `<div style="margin-bottom:26px">
          ${label(v, C.text)}
          <div style="display:flex;gap:40px;align-items:flex-end;margin-top:8px">${
            [24, 32, 48].map((px) => `<div style="text-align:center">
              ${wordmarkSvg(v, g, px)}
              <div style="font:600 9px -apple-system;color:${C.text};opacity:.5;margin-top:6px">${px}px</div>
            </div>`).join("")}
          </div></div>`).join(""),
        C.bg, uri, 820, 380, scale);

      // 3. Favicons at every delivered size, on the ground and on a plate.
      await sheet(cdp, `favicons-${g}-${scale}x.png`,
        VARIANTS.map((v) => `<div style="margin-bottom:22px">
          ${label(v, C.text)}
          <div style="display:flex;gap:26px;align-items:flex-end;margin-top:8px">${
            [16, 32, 180, 512].map((px) => `<div style="text-align:center">
              <div style="width:${Math.min(px, 120)}px;height:${Math.min(px, 120)}px">${
                faviconSvg(v, g).replace("<svg ", `<svg width="${Math.min(px, 120)}" height="${Math.min(px, 120)}" `)}</div>
              <div style="font:600 9px -apple-system;color:${C.text};opacity:.5;margin-top:6px">${px}${px > 120 ? " (shown 120)" : ""}</div>
            </div>`).join("")}
          </div></div>`).join(""),
        C.bg, uri, 620, 600, scale);
     }
    }

    // 4. The 16px row on its own, both grounds, 1x and 2x: the legibility floor.
    for (const scale of [1, 2]) {
      await sheet(cdp, `floor-16px-${scale}x.png`,
        `<div style="display:flex;gap:30px">${
          (["light", "dark"] as const).map((g) => `<div style="background:${G[g].bg};padding:16px;border-radius:6px">
            <div style="display:flex;gap:18px;align-items:center">${
              VARIANTS.map((v) => faviconSvg(v, g).replace("<svg ", '<svg width="16" height="16" ')).join("")
            }</div>${label(`${g} · 16px`, G[g].text)}</div>`).join("")
        }</div>`, "#8C8C8C", uri, 340, 110, scale);
    }

    // 5. The favicon set as files. A favicon is a raster everywhere it
    //    matters, and the plate is the brand's own sand so the mark holds its
    //    shape against both a light and a dark browser chrome.
    for (const px of [16, 32, 180, 512]) {
      const plate = faviconSvg(FAVICON_VARIANT, "light", G.light.bg)
        .replace("<svg ", `<svg width="${px}" height="${px}" `);
      await renderHtmlToPng(cdp,
        `<body style="margin:0;width:${px}px;height:${px}px">${plate}</body>`,
        path.join(OUT, `favicon-${px}.png`), px, px, 1);
    }

    // 6. The share card.
    const og = `<div style="width:1200px;height:630px;background:${G.light.bg};position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px">
      ${wordmarkSvg("short", "light", 104)}
      <div style="font-family:'FrauncesI',Georgia,serif;font-style:italic;font-size:33px;color:${G.light.text};opacity:.74;letter-spacing:-0.01em">${TAGLINE}</div>
    </div>`;
    await renderHtmlToPng(cdp, `<style>${FACE(uri)}</style><body style="margin:0">${og}</body>`,
      path.join(OUT, "og-vidimus-1200x630.png"), 1200, 630, 1);
    await renderHtmlToPng(cdp, `<style>${FACE(uri)}</style><body style="margin:0">${og}</body>`,
      path.join(SHEETS, "og-2x.png"), 1200, 630, 2);
  } finally {
    session.stop();
  }

  console.log(`nib 45deg  slant 8deg  thick ${c.thick.toFixed(1)}  thin ${c.thin.toFixed(1)}  contrast ${c.ratio.toFixed(2)}:1`);
  console.log(`assets  -> ${path.relative(process.cwd(), OUT)}`);
  console.log(`review  -> ${path.relative(process.cwd(), SHEETS)}`);
  for (const f of fs.readdirSync(SHEETS).sort()) console.log(`   ${f}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
