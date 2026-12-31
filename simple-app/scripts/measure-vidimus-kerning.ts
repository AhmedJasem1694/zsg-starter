/**
 * What the gap between the V and "idimus" actually measures, in a browser.
 *
 * The kerning constants in make-vidimus-assets.ts are facts about Fraunces at
 * one size with one tracking, and a comment recording a measurement is only
 * worth having if the measurement can be taken again. This takes it.
 *
 * ── What it measures ──────────────────────────────────────────────────────
 *
 * The gap between two letters is the narrowest neck of the white between them:
 * for every scanline where both have ink, the horizontal clearance, and then
 * the smallest of those. That is the number an eye reads as spacing, and it is
 * not the gap between the bounding boxes. On this wordmark the two differ by
 * an order of magnitude, because the V's box is sized by an exit flourish that
 * climbs away above the writing line and is nowhere near the word.
 *
 * ── How ───────────────────────────────────────────────────────────────────
 *
 * The shipped SVG is read off disk and split into its two halves, the drawn
 * letter and the typeset word, which are rasterised separately onto one grid.
 * Separately because the fix tucks the word under the V's arm, so the two
 * overlap in columns and nothing that segments by blank columns can tell them
 * apart any more. The word is then segmented by column, which is safe: the six
 * typeset letters do not overlap each other.
 *
 *   npx tsx scripts/measure-vidimus-kerning.ts
 *
 * Run it after changing TYPE_SIZE, the tracking, the family, the nib or a
 * flourish. It exits non-zero if what shipped is not what the constants claim.
 */

import fs from "fs";
import path from "path";
import { markPath, rightEdgeAt, VARIANTS, type Variant } from "./make-vidimus-mark";
import { KERNING, textAnchor } from "./make-vidimus-assets";
import { launchChrome, sleep, type CDP } from "./lib/cdp";

const ROOT = path.resolve(import.meta.dirname, "..");
const BRAND = path.join(ROOT, "client/public/brand");

/** Tolerance in design units. One raster step is 1/SC, so this is generous. */
const TOL = 0.6;
/** Pixels per design unit. 8 resolves a hundredth of the type size. */
const SC = 8;
/** One frame for every render, wide enough to hold the old box-spaced anchor. */
const FRAME = { x: -60, y: -40, w: 520, h: 190 };
const PX_W = FRAME.w * SC, PX_H = FRAME.h * SC;

const fontUri = () =>
  "data:font/woff2;base64," +
  fs.readFileSync(path.join(ROOT, "client/public/fonts/Fraunces-Variable.woff2")).toString("base64");

/** The shipped wordmark, split into the letter and the word. */
function shipped(variant: Variant) {
  const file = path.join(BRAND, `wordmark-${variant}-light.svg`);
  const svg = fs.readFileSync(file, "utf8");
  const d = /<path d="([^"]+)"/.exec(svg)?.[1];
  const text = /<text x="([-\d.]+)" y="([-\d.]+)"[^>]*>([^<]+)<\/text>/.exec(svg);
  if (!d || !text) throw new Error(`${file}: expected one path and one text element`);
  return { file, d, x: Number(text[1]), y: Number(text[2]), word: text[3]! };
}

function frame(inner: string, uri: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}">
  <defs><style>@font-face{font-family:'Fraunces';src:url('${uri}') format('woff2-variations');font-weight:100 900;font-style:normal}</style></defs>
  ${inner}
</svg>`;
}

const wordAt = (word: string, x: number, y: number, uri: string) =>
  frame(`<text x="${x}" y="${y}" fill="#000" style="font-family:'Fraunces',Georgia,serif;font-size:${KERNING.TYPE_SIZE}px;font-weight:500;letter-spacing:${KERNING.TRACKING}">${word}</text>`, uri);

/**
 * Per-row ink extents, and the same restricted to each column-separated group.
 *
 * Alpha at or above half counts as ink: an antialiased edge has to fall on one
 * side or the other, and half is the only choice that is not a bias.
 */
const PAGE = `<body style="margin:0;background:#fff"><script>
window.profile = async function(svg, pxW, pxH) {
  const img = new Image();
  img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  await img.decode();
  const c = document.createElement('canvas');
  c.width = pxW; c.height = pxH;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, pxW, pxH);
  ctx.drawImage(img, 0, 0, pxW, pxH);
  const d = ctx.getImageData(0, 0, pxW, pxH).data;
  const left = new Int32Array(pxH).fill(-1), right = new Int32Array(pxH).fill(-1);
  const colHas = new Uint8Array(pxW);
  for (let y = 0; y < pxH; y++) for (let x = 0; x < pxW; x++) {
    if (d[(y * pxW + x) * 4 + 3] >= 128) { if (left[y] < 0) left[y] = x; right[y] = x; colHas[x] = 1; }
  }
  const spans = [];
  let s = -1;
  for (let x = 0; x <= pxW; x++) {
    if (x < pxW && colHas[x]) { if (s < 0) s = x; }
    else if (s >= 0) { spans.push([s, x - 1]); s = -1; }
  }
  const groups = spans.map(function (g) {
    const L = new Int32Array(pxH).fill(-1), R = new Int32Array(pxH).fill(-1);
    for (let y = 0; y < pxH; y++) for (let x = g[0]; x <= g[1]; x++) {
      if (d[(y * pxW + x) * 4 + 3] >= 128) { if (L[y] < 0) L[y] = x; R[y] = x; }
    }
    return { x0: g[0], x1: g[1], L: Array.from(L), R: Array.from(R) };
  });
  return { left: Array.from(left), right: Array.from(right), groups: groups };
};
</script></body>`;

type Group = { x0: number; x1: number; L: number[]; R: number[] };
type Prof = { left: number[]; right: number[]; groups: Group[] };

const toX = (px: number) => FRAME.x + px / SC;
const toY = (row: number) => FRAME.y + row / SC;

async function profile(cdp: CDP, svg: string): Promise<Prof> {
  const res = await cdp.send<{ result: { value: Prof } }>("Runtime.evaluate", {
    expression: `window.profile(${JSON.stringify(svg)}, ${PX_W}, ${PX_H})`,
    awaitPromise: true,
    returnByValue: true,
  });
  return res.result.value;
}

/** The narrowest horizontal neck of white between a left shape and a right one. */
function neck(aRight: number[], bLeft: number[]): { gap: number; y: number } {
  let best = Infinity, row = -1;
  for (let y = 0; y < PX_H; y++) {
    if (aRight[y]! < 0 || bLeft[y]! < 0) continue;
    const c = bLeft[y]! - aRight[y]! - 1;
    if (c < best) { best = c; row = y; }
  }
  return { gap: best / SC, y: toY(row) };
}

async function main() {
  const uri = fontUri();
  const session = await launchChrome(9793, 400, 300);
  const { cdp } = session;
  const problems: string[] = [];
  try {
    await cdp.send("Page.navigate", { url: `data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}` });
    await sleep(500);

    /* ── The word's own rhythm ── */
    const ref = shipped("none");
    const word = await profile(cdp, wordAt(ref.word, 0, 100, uri));
    const names = [..."idimus"];
    if (word.groups.length !== 6) throw new Error(`expected 6 letters, segmented ${word.groups.length}`);
    console.log(`"${ref.word}" in Fraunces, ${KERNING.TYPE_SIZE}px, tracking ${KERNING.TRACKING}`);
    const pairs = names.slice(0, -1).map((n, i) => ({
      pair: `${n}-${names[i + 1]}`,
      ...neck(word.groups[i]!.R, word.groups[i + 1]!.L),
    }));
    for (const p of pairs) console.log(`  ${p.pair}  ${p.gap.toFixed(2)}u  at y ${p.y.toFixed(1)}`);
    const iToD = pairs[0]!.gap;
    if (Math.abs(iToD - KERNING.iToD) > TOL) {
      problems.push(`i-to-d measures ${iToD.toFixed(2)}, KERN.iToD says ${KERNING.iToD}`);
    }

    /* ── The i's left edge, as the constant records it ── */
    const i = word.groups[0]!;
    console.log(`\nthe i's left edge, as an offset from the anchor:`);
    const rows = KERNING.iLeft.map(([y, left]) => {
      const row = Math.round((y - FRAME.y) * SC);
      const got = i.L[row]! < 0 ? null : toX(i.L[row]!);
      return { y, left, got };
    });
    for (const r of rows) {
      const flag = r.got === null ? "  no ink on this scanline"
        : Math.abs(r.got - r.left) > TOL ? `  <- recorded ${r.left}` : "";
      console.log(`  y ${String(r.y).padStart(6)}  ${r.got === null ? "   -" : r.got.toFixed(2)}${flag}`);
      if (r.got === null) problems.push(`KERN.iLeft has a scanline at y ${r.y} where the i has no ink`);
      else if (Math.abs(r.got - r.left) > TOL) problems.push(`KERN.iLeft[${r.y}] says ${r.left}, measures ${r.got.toFixed(2)}`);
    }

    /* ── What the wordmark ships, per variant ── */
    console.log(`\nthe V against the i, per variant (target ${iToD.toFixed(2)}u, the i-to-d neck):`);
    for (const v of VARIANTS) {
      const s = shipped(v);
      const { box } = markPath(v);
      const letter = await profile(cdp, frame(`<path d="${s.d}" fill="#000" fill-rule="nonzero"/>`, uri));
      const set = await profile(cdp, wordAt(s.word, s.x, s.y, uri));
      const got = neck(letter.right, set.left);
      // What spacing off the bounding box used to give, kept measurable.
      const boxed = await profile(cdp, wordAt(s.word, box.x + box.w + 26, s.y, uri));
      const was = neck(letter.right, boxed.left);
      console.log(
        `  ${v.padEnd(6)} anchor ${s.x.toFixed(2).padStart(7)}  gap ${got.gap.toFixed(2).padStart(5)}u at y ${got.y.toFixed(1).padStart(5)}` +
        `   (box + 26 would be ${(box.x + box.w + 26).toFixed(2)}, gap ${was.gap.toFixed(2)}u)`,
      );
      if (Math.abs(s.x - textAnchor(v)) > 0.01) {
        problems.push(`${v}: shipped anchor ${s.x} is not textAnchor() ${textAnchor(v).toFixed(2)}; regenerate`);
      }
      if (Math.abs(got.gap - iToD) > TOL) {
        problems.push(`${v}: V-to-i gap ${got.gap.toFixed(2)} is not the i-to-d neck ${iToD.toFixed(2)}`);
      }
    }

    /* ── The flourish must not move the word ── */
    const anchors = VARIANTS.map(textAnchor);
    console.log(`\nanchors: ${anchors.map((a) => a.toFixed(2)).join("  ")}`);
    if (Math.max(...anchors) - Math.min(...anchors) > 0.01) {
      problems.push(`the three variants set the word at different x; a flourish is moving it`);
    }
    console.log(`V right edge at the binding scanline: ${VARIANTS.map((v) => (rightEdgeAt(v, 42) ?? NaN).toFixed(2)).join("  ")}`);
  } finally {
    session.stop();
  }

  if (problems.length) {
    console.error(`\n${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exitCode = 1;
  } else {
    console.log(`\nthe shipped wordmarks match the recorded metrics.`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
