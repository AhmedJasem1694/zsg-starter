/**
 * The wordmark is one word, and stays one word.
 *
 * "idimus" used to be spaced off the mark's bounding box, and the box's right
 * edge is the tip of the exit flourish, which climbs away above the writing
 * line and is nowhere near the letters. That put 54.6, 63.5 and 66.6 units of
 * white between the V and the i on the three variants, against 6.1 inside
 * "idimus" itself: it read as "V idimus", two words, and as three different
 * wordmarks. The letters are now spaced off the V's own stroke, on the
 * scanlines the word and the letter share.
 *
 * ── What this holds down, and what it cannot ──────────────────────────────
 *
 * It reads the geometry back out of the emitted SVG, parsing the path and the
 * text anchor from the string rather than asking the generator what it meant,
 * so it is a check on the artefact. The V's edge is re-derived here by
 * intersecting scanlines with the parsed outline, independently of
 * `rightEdgeAt`, so a change to the nib, the slant, the stroke or a flourish
 * is caught by its effect rather than trusted not to have one.
 *
 * What it cannot do is measure Fraunces: a browser is needed for that, and the
 * font-side numbers in KERNING are its findings, carried here as data.
 * `npx tsx scripts/measure-vidimus-kerning.ts` re-takes those measurements
 * against the shipped files and fails if they have drifted.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { markPath, markSvg, faviconSvg, VARIANTS, type Variant } from "../make-vidimus-mark";
import { KERNING, textAnchor, wordmarkSvg } from "../make-vidimus-assets";

/**
 * Half a design unit, which is half a percent of the type size.
 *
 * Tight enough that the defect this exists for, an eight-fold gap, fails by
 * two orders of magnitude; loose enough to absorb the outline being written
 * out at two decimal places.
 */
const TOL = 0.5;

const BRAND = path.resolve(import.meta.dirname, "../../client/public/brand");

type Pt = { x: number; y: number };

/** The rings of a generated outline, read back out of its `d` attribute. */
function ringsFrom(d: string): Pt[][] {
  return d
    .split("M")
    .map((s) => s.replace(/Z/g, "").trim())
    .filter(Boolean)
    .map((ring) =>
      ring.split("L").map((p) => {
        const [x, y] = p.trim().split(/\s+/).map(Number);
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`bad point "${p}"`);
        return { x: x!, y: y! };
      }),
    );
}

/** The rightmost ink on one scanline, from the parsed outline. */
function rightEdge(rings: Pt[][], y: number): number | null {
  let best = -Infinity;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!, q = ring[(i + 1) % ring.length]!;
      if ((p.y <= y && q.y > y) || (q.y <= y && p.y > y)) {
        best = Math.max(best, p.x + ((y - p.y) / (q.y - p.y)) * (q.x - p.x));
      }
    }
  }
  return best === -Infinity ? null : best;
}

/** What an emitted wordmark actually contains. */
function parse(svg: string) {
  const d = /<path d="([^"]+)"/.exec(svg)?.[1];
  const text = /<text x="([-\d.]+)" y="([-\d.]+)"/.exec(svg);
  const style = /<text[^>]*\sstyle="([^"]+)"/.exec(svg)?.[1] ?? "";
  const view = /viewBox="([^"]+)"/.exec(svg)?.[1]?.split(/\s+/).map(Number) ?? [];
  if (!d || !text) throw new Error("expected one path and one text element");
  return { rings: ringsFrom(d), anchor: Number(text[1]), baseline: Number(text[2]), style, view };
}

/**
 * The narrowest white between the V and the i, on the scanlines the i has ink.
 *
 * The same quantity the browser measures as the neck between two letters,
 * evaluated against the measured profile of the i rather than against a
 * raster: clearance on a scanline is the i's left edge there minus the V's
 * right edge there, and the gap is the smallest of those.
 */
function vToI(rings: Pt[][], anchor: number): { gap: number; y: number } {
  let best = Infinity, at = NaN;
  for (const [y, left] of KERNING.iLeft) {
    const edge = rightEdge(rings, y);
    if (edge === null) continue;
    const clear = anchor + left - edge;
    if (clear < best) { best = clear; at = y; }
  }
  return { gap: best, y: at };
}

describe("the Vidimus wordmark is kerned as one word", () => {
  const emitted = Object.fromEntries(
    VARIANTS.map((v) => [v, parse(wordmarkSvg(v, "light"))]),
  ) as Record<Variant, ReturnType<typeof parse>>;

  it.each(VARIANTS)("sets the V-to-i gap to the word's own i-to-d gap (%s)", (v) => {
    const { gap } = vToI(emitted[v].rings, emitted[v].anchor);
    expect(gap).toBeGreaterThan(0); // the letters must not touch the stroke
    expect(gap).toBeCloseTo(KERNING.iToD, 1);
    expect(Math.abs(gap - KERNING.iToD)).toBeLessThanOrEqual(TOL);
  });

  it("puts the word in the same place on all three variants", () => {
    /**
     * The flourishes differ in length and in nothing else, so they must not
     * move the word: below the flourish all three are the same stroke. This is
     * the assertion the old rule failed, because a bounding box grows with a
     * flourish and the letter beside it does not.
     */
    const anchors = VARIANTS.map((v) => emitted[v].anchor);
    expect(Math.max(...anchors) - Math.min(...anchors)).toBeLessThanOrEqual(0.01);

    const gaps = VARIANTS.map((v) => vToI(emitted[v].rings, emitted[v].anchor).gap);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(TOL);
  });

  it("is not spaced off the bounding box, and says what that would cost", () => {
    /**
     * The regression this guards against has a name and a shape: anchoring to
     * `box.x + box.w + GAP`. Recorded as what it would do rather than as a
     * rule against writing it, because the number is the argument.
     */
    const was = VARIANTS.map((v) => {
      const { box } = markPath(v);
      return vToI(emitted[v].rings, box.x + box.w + 26).gap;
    });
    for (const gap of was) expect(gap).toBeGreaterThan(8 * KERNING.iToD);
    expect(Math.max(...was) - Math.min(...was)).toBeGreaterThan(10);
  });

  it("tucks the word under the arm rather than standing it off the box", () => {
    // The i begins left of where the V's outline reaches at its widest, which
    // is only possible because the spacing follows the stroke down.
    for (const v of VARIANTS) {
      const { box } = markPath(v);
      expect(emitted[v].anchor).toBeLessThan(box.x + box.w);
    }
  });

  it("keeps the whole word inside the viewBox", () => {
    /**
     * An SVG clips to its viewport, and this mark has lost the right half of
     * its final s to a short viewBox twice already.
     *
     * This read `- 0.01` until the rounding was fixed, and the tolerance was
     * not covering float noise: every shipped wordmark really did end 0.01
     * short of its word, because the box was measured against `textAnchor`'s
     * exact value and the rounded one was written into the file. A tolerance
     * the width of the defect is indistinguishable from no test at all, so
     * this now holds exactly. If it ever needs slack again, the slack is the
     * bug.
     */
    for (const v of VARIANTS) {
      const [vx, , vw] = emitted[v].view;
      expect(vx! + vw!).toBeGreaterThanOrEqual(emitted[v].anchor + KERNING.WORD_W);
    }
  });

  it("never rounds a viewport inward, on any emitted file", () => {
    /**
     * The general rule behind the test above, checked on every asset this
     * generator writes rather than on the wordmark alone.
     *
     * Ink rounds to nearest, because a path coordinate is a point on a closed
     * ring and a ring has no outward. A viewport rounds away from its content,
     * because the two directions cost differently: outward is a hundredth of a
     * unit of empty space, inward is missing ink.
     */
    for (const v of VARIANTS) {
      const { box } = markPath(v);
      /**
       * `tight` says whether the viewport is meant to sit on the letter. The
       * mark and the wordmark are cropped to their content, so for those
       * "outward" also means "by no more than one step of the grid". The
       * favicon is a square tile carrying 26% optical margin on purpose, so it
       * is held to containment only: asserting tightness there would be
       * asserting that the icon has no margin, which is a different mark.
       */
      const files: Array<[string, string, boolean]> = [
        ["mark", markSvg(v, "light"), true],
        ["wordmark", wordmarkSvg(v, "light"), true],
        ["favicon", faviconSvg(v, "light"), false],
        ["favicon on a plate", faviconSvg(v, "light", "#fff"), false],
      ];
      for (const [name, svg, tight] of files) {
        const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number);
        const where = `${name} (${v})`;
        expect(x, `${where} clips the left`).toBeLessThanOrEqual(box.x);
        expect(y, `${where} clips the top`).toBeLessThanOrEqual(box.y);
        expect(x! + w!, `${where} clips the right`).toBeGreaterThanOrEqual(box.x + box.w);
        expect(y! + h!, `${where} clips the bottom`).toBeGreaterThanOrEqual(box.y + box.h);
        if (!tight) continue;
        expect(x, `${where} is padded beyond the grid`).toBeGreaterThan(box.x - 0.01);
        expect(y, `${where} is padded beyond the grid`).toBeGreaterThan(box.y - 0.01);
        expect(y! + h!, `${where} is padded beyond the grid`).toBeLessThan(box.y + box.h + 0.01);
      }
    }
  });

  it("covers the favicon plate to the edge of its viewport", () => {
    // The plate is the icon's background. Rounded separately from the viewBox
    // it would sit a hundredth inside it, which is a transparent hairline
    // around an icon that is meant to be a solid tile.
    for (const v of VARIANTS) {
      const svg = faviconSvg(v, "light", "#ffffff");
      const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number);
      const r = /<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/.exec(svg)!;
      expect([r[1], r[2], r[3], r[4]].map(Number)).toEqual([x, y, w, h]);
    }
  });

  it("keeps the declared size in step with the viewBox", () => {
    // `width`/`height` and the viewBox are two statements of one aspect ratio.
    // Taking one from the exact box and the other from the rounded one makes
    // the renderer reconcile them by scaling the letter.
    for (const v of VARIANTS) {
      for (const [svg, px] of [[markSvg(v, "light", 64), 64], [wordmarkSvg(v, "light", 64), 64]] as const) {
        const [, , w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number);
        const dw = Number(/ width="(\d+)"/.exec(svg)![1]);
        const dh = Number(/ height="(\d+)"/.exec(svg)![1]);
        // One of the two is `px`; the other is that ratio, to the nearest pixel.
        const expected = dh === px ? Math.round((px * w!) / h!) : Math.round((px * h!) / w!);
        expect(dh === px ? dw : dh).toBe(expected);
      }
    }
  });

  it("is still set at the size and tracking the metrics were measured at", () => {
    // Every number in KERNING is a fact about Fraunces at one size with one
    // tracking. Change either and they are no longer about this wordmark.
    for (const v of VARIANTS) {
      expect(emitted[v].style).toContain(`font-size:${KERNING.TYPE_SIZE}px`);
      expect(emitted[v].style).toContain(`letter-spacing:${KERNING.TRACKING}`);
    }
  });

  it("matches the assets committed to client/public/brand", () => {
    // A generator nobody has run since the last edit is a generator that
    // disagrees with what ships.
    for (const v of VARIANTS) {
      for (const g of ["light", "dark"] as const) {
        const file = path.join(BRAND, `wordmark-${v}-${g}.svg`);
        expect(fs.readFileSync(file, "utf8"), `${file} is stale; re-run make-vidimus-assets.ts`)
          .toBe(wordmarkSvg(v, g));
      }
    }
  });

  it("agrees with the generator's own anchor", () => {
    for (const v of VARIANTS) expect(emitted[v].anchor).toBeCloseTo(textAnchor(v), 2);
  });
});
