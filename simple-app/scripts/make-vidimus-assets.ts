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
 * contrast is deliberate, so the two are aligned on the two things they share
 * and left alone everywhere else: a common baseline, and one rhythm. The V's
 * point overshoots the baseline, as a pen point does, and the letters sit on
 * it; the first letter is spaced off the V's own stroke to the same clearance
 * the letters keep from each other, so the mark is one word. See KERN below
 * for what that cost to get wrong.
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
import {
  markPath,
  faviconSvg,
  markSvg,
  baselineIn,
  contrast,
  rightEdgeAt,
  outward,
  viewBoxOf,
  VARIANTS,
  type Variant,
} from "./make-vidimus-mark";
import { launchChrome, renderHtmlToPng, type CDP } from "./lib/cdp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "client/public/brand");
const SHEETS = path.join(OUT, "review");

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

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

const TYPE_SIZE = 94;
/** The tracking the metrics below were measured at. Changing it restates them. */
const TRACKING = "-0.02em";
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

/* ── Kerning the word to the letter ───────────────────────────────────── */

/**
 * Where "idimus" starts, and why it is not a gap from the bounding box.
 *
 * It was `box.x + box.w + 26`, and that reads as two words. The box's right
 * edge is the tip of the exit flourish, which climbs away above the writing
 * line: it stands 23 units right of any ink the word is actually beside on the
 * plain variant, 32 on the short one and 35 on the long. Spacing from it put a
 * measured 54.6, 63.5 and 66.6 units of white between the V and the i, against
 * 6.1 inside "idimus" itself. Nine to eleven times the word's own rhythm, and
 * three different values for what is supposed to be one wordmark.
 *
 * So the word is spaced against the letter instead, on the scanlines the
 * letter and the word share. `rightEdgeAt` answers that, and below the
 * flourish all three variants are the same stroke, so one rule spaces all
 * three and the flourish stops moving the word. A flourish is something that
 * happens above the word, not something the word has to stand clear of.
 *
 * ── The numbers ───────────────────────────────────────────────────────────
 *
 * Measured in Chrome against the embedded face, not estimated, and
 * reproducible: `npx tsx scripts/measure-vidimus-kerning.ts` prints all of
 * them and checks what this file emits against them. Restate them if
 * TYPE_SIZE, TRACKING or the family changes, because every one is a fact
 * about Fraunces at this size.
 */
const KERN = {
  /**
   * The narrowest neck of white between the i and the d: the word's own
   * rhythm, and what the V-to-i gap is set to match. Measured as the smallest
   * horizontal clearance on any scanline where both letters have ink, which is
   * the i's stem against the widest point of the d's bowl, at y 78.8.
   *
   * The other pairs run 0.9 (d-i), 1.1 (i-m), 7.0 (m-u) and 4.6 (u-s): the
   * serifs nearly touch at the baseline and the open counters stand off. i-d
   * is the pair the brief names and sits mid-range.
   */
  iToD: 6.13,
  /**
   * The i's left edge, as an offset from the text anchor, on the scanlines
   * where it could come closest to the V's rising arm.
   *
   * The arm leans right as it climbs, roughly 0.53 units of x per unit of y,
   * so the i's topmost ink is what meets it: the dot, whose upper left corner
   * cuts in from 10.0 to 5.25 over four units of height, sampled here at every
   * unit. The rest of the letter is carried too, so "closest approach" is
   * measured against the whole i rather than assumed to be the dot: the head
   * serif flares out to 2.13, the stem holds 6.63, the foot serif reaches 2.0.
   * Those lose to the dot by nine units and more, which is the whole reason
   * the word tucks under the arm rather than standing off it.
   *
   * Every scanline here has to be one the i actually has ink across, and has
   * to sit inside a stroke rather than along its edge. The x-height row, 58,
   * was the obvious place to sample the stem and is neither: it lands on the
   * head serif's top edge, where coverage is partial and only the right end of
   * it reaches half alpha, so it measured 15.0.
   */
  iLeft: [
    [38.88, 10.0], [40, 7.5], [41, 6.5], [42, 5.88], [43, 5.5], [44, 5.25],
    [45, 5.25], [46, 5.25], [47, 5.5], [62, 2.13], [80, 6.63], [99.5, 2.0],
  ] as Array<[number, number]>,
};

/**
 * The x "idimus" is set from, so that its closest approach to the V equals the
 * word's own i-to-d neck.
 *
 * Closed form rather than a search: the clearance on a scanline is
 * `anchor + iLeft(y) - rightEdgeAt(y)`, so the tightest scanline is the one
 * with the largest `rightEdgeAt(y) - iLeft(y)` and the anchor that puts the
 * target clearance there clears everywhere else by more.
 */
export function textAnchor(variant: Variant): number {
  const tight = Math.max(
    ...KERN.iLeft.map(([y, left]) => {
      const edge = rightEdgeAt(variant, y);
      return edge === null ? -Infinity : edge - left;
    }),
  );
  return tight + KERN.iToD;
}

export function wordmarkSvg(variant: Variant, ground: "light" | "dark", px?: number): string {
  const { d, box } = markPath(variant);
  const base = box.y + baselineIn(variant);
  /**
   * The anchor as emitted, not as computed.
   *
   * The viewport has to hold the word that is actually written into the file,
   * and `fmt` can move the anchor up to half a hundredth right of the exact
   * value `textAnchor` returns. Measuring the box against the exact number and
   * then writing the rounded one is how the right edge came out 0.01 short of
   * the word on every shipped wordmark.
   */
  const anchor = fmt(textAnchor(variant));
  // The flourish is shorter than the word on every variant, but take the wider
  // of the two rather than assume it: an SVG clips to its viewport.
  const right = Math.max(box.x + box.w, Number(anchor) + WORD_W);
  const vb = outward({ ...box, w: right - box.x });
  const dim = px ? ` width="${Math.round((px * vb.w) / vb.h)}" height="${px}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${dim} viewBox="${viewBoxOf(vb)}" role="img" aria-label="Vidimus">
  <path d="${d}" fill="${G[ground].ink}" fill-rule="nonzero"/>
  <text x="${anchor}" y="${base}" fill="${G[ground].text}"
    style="font-family:'Fraunces',Georgia,serif;font-size:${TYPE_SIZE}px;font-weight:500;letter-spacing:${TRACKING}">idimus</text>
</svg>`;
}

export const KERNING = { ...KERN, TYPE_SIZE, TRACKING, WORD_W };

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

  /**
   * The favicon the site actually serves, as opposed to the six above.
   *
   * Those are the mark on nothing, which is the right form for placing on a
   * surface you control. A browser tab is not one: the chrome behind it is
   * light or dark at the reader's choosing, and a transparent mark in one ink
   * disappears against one of them. So this carries the brand's own sand
   * plate, the same decision the legal brand's favicon.svg makes with navy,
   * and is the only variant with a plate because it is the only one that has
   * to survive a ground it did not pick.
   */
  fs.writeFileSync(
    path.join(OUT, "favicon-tile.svg"),
    faviconSvg(FAVICON_VARIANT, "light", G.light.bg),
  );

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
    //
    //    Each size has somewhere it is read: 16 and 32 are the tab, 180 is
    //    the iOS home screen, and 192 and 512 are what the web app manifest
    //    names. A brand that declares a manifest and has no icon for it
    //    installs under the other brand's icon.
    for (const px of [16, 32, 180, 192, 512]) {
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

/**
 * Only when run, not when imported.
 *
 * The kerning lives in this file and the measurement script and the test both
 * read it from here, and without the guard importing it launched Chrome and
 * rewrote every asset as a side effect of asking what the anchor was.
 */
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
