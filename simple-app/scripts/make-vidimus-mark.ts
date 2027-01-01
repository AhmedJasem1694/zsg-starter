/**
 * The Vidimus V, drawn as a broad-nib hand rather than stroked.
 *
 * ── Why the geometry is generated and not drawn ───────────────────────────
 *
 * The previous mark was `<path stroke-width="9">`, which is a pen of constant
 * width: it cannot have thick-thin contrast, because SVG strokes the same
 * weight in every direction. A broad-nib pen is a flat edge held at a fixed
 * angle, and that one fact produces everything calligraphy looks like. Strokes
 * running across the nib are thick, strokes running along it are thin, and the
 * terminals are flat because the nib edge is flat.
 *
 * So the outline is computed rather than described. The nib offset is a
 * CONSTANT vector: the pen angle does not change as the hand moves, which is
 * exactly why thickness varies with direction. Sample the centreline, offset
 * every sample by +n, walk back offsetting by -n, close. Thick-thin contrast,
 * flat entry and exit, and a true pen join at the vertex all fall out of that
 * without being drawn in.
 *
 * ── The letter ────────────────────────────────────────────────────────────
 *
 * Chancery italic, as a notary would have opened a vidimus: the word means
 * "we have seen", and these were attestation copies, so the hand is the
 * formal cursive of a fifteenth-century chancery rather than a display script.
 *
 *   nib at 45 degrees            thick down-stroke, thin up-stroke, about 2.3:1
 *   8 degree slant               inside the 7-10 the brief asks for
 *   vertex 8 units below         the point overshoots as a pen point does
 *   subtly curved strokes        a hand does not draw a straight line
 *   flat terminals               the nib edge, not a round cap
 *
 * Three variants differing only in flourish length, as asked: none, short,
 * long. Nothing else changes between them, so the choice is about the
 * flourish and not about the letter.
 *
 * ── Reading at both ends ──────────────────────────────────────────────────
 *
 * The brief wants it to read as a V at 16px and as calligraphy at 512px,
 * which pull in opposite directions: contrast is what makes it calligraphic
 * and the thin stroke is what disappears first. The nib width is set so the
 * thin stroke is about 1.3 device pixels at 16px, which holds. The entry
 * flourish runs nearly along the nib and so is close to a hairline, which is
 * what a real entry stroke is; it fades at favicon sizes and the letter does
 * not depend on it. That is why "none" is a variant rather than a mistake.
 */

import fs from "fs";
import path from "path";

const OUT = path.resolve(import.meta.dirname, "../client/public/brand");

/* ── Pen ──────────────────────────────────────────────────────────────── */

/** Nib angle in degrees, measured as a traditional pen angle above horizontal. */
const NIB_DEG = 45;
/** Nib width in design units. Set from the 16px legibility floor; see header. */
const NIB_W = 24;
/** Italic slant. The brief asks for 7-10. */
const SLANT_DEG = 8;

const BASELINE = 100;

/** Constant nib offset. y is negated because SVG's y runs down the page. */
const NIB = {
  x: Math.cos((NIB_DEG * Math.PI) / 180) * (NIB_W / 2),
  y: -Math.sin((NIB_DEG * Math.PI) / 180) * (NIB_W / 2),
};

type Pt = { x: number; y: number };
type Cubic = [Pt, Pt, Pt, Pt];

const pt = (x: number, y: number): Pt => ({ x, y });

function cubicAt([p0, p1, p2, p3]: Cubic, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** Samples a chain of cubics into one polyline, dropping duplicated joins. */
function sample(chain: Cubic[], perSegment = 48): Pt[] {
  const out: Pt[] = [];
  chain.forEach((seg, i) => {
    for (let k = i === 0 ? 0 : 1; k <= perSegment; k++) {
      out.push(cubicAt(seg, k / perSegment));
    }
  });
  return out;
}

/**
 * The italic slant, as a shear about the baseline.
 *
 * Applied to the finished outline rather than to the skeleton, so the nib
 * angle is the angle of the pen relative to the writing line, which is how a
 * scribe holds it. Shearing first would have slanted the pen as well as the
 * letter and flattened the contrast.
 */
function slant(p: Pt): Pt {
  return { x: p.x + (BASELINE - p.y) * Math.tan((SLANT_DEG * Math.PI) / 180), y: p.y };
}

/**
 * Ink, at two decimal places. Nearest is right here and only here: a path
 * coordinate is a point on a closed ring, and a ring has no outward. Nudging
 * one vertex away from the centroid would not enlarge the letter, it would
 * deform it, and on the return side of a nib ring it would thin the stroke.
 */
const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

/**
 * ── Viewports round outward, ink rounds to nearest ────────────────────────
 *
 * An SVG clips to its viewport, so the two directions are not comparable: a
 * box rounded outward costs a hundredth of a unit of empty space, and a box
 * rounded inward removes ink. `fmt` on a viewBox is therefore wrong half the
 * time by construction, and was: `wordmark-none-light.svg` shipped with its
 * right edge at 345.80 against the 345.81 the word needs. Nothing clipped,
 * because WORD_W carries seven units of margin over the measured advance, but
 * the test that should have caught it had a `- 0.01` tolerance absorbing
 * exactly this, which is how a latent defect becomes a permanent one.
 *
 * The epsilon is there so a value already on the grid stays put: `2 * 100` is
 * 200.00000000000003 in binary, and a bare ceil would widen it to 2.01.
 */
const EPS = 1e-9;
const floor2 = (n: number) => Math.floor(n * 100 + EPS) / 100;
const ceil2 = (n: number) => Math.ceil(n * 100 - EPS) / 100;
const grid = (n: number) => Math.round(n * 100) / 100;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The smallest box on the hundredth grid that contains this one.
 *
 * Width is taken from the rounded origin to the rounded far edge rather than
 * by rounding `w` on its own, because rounding an origin and an extent
 * separately can still land the far edge inside the content.
 */
export function outward(b: Box): Box {
  const x = floor2(b.x);
  const y = floor2(b.y);
  return { x, y, w: grid(ceil2(b.x + b.w) - x), h: grid(ceil2(b.y + b.h) - y) };
}

/** A box already on the grid, as a viewBox attribute value. */
export const viewBoxOf = (b: Box) => `${b.x} ${b.y} ${b.w} ${b.h}`;

/** Signed area. Negative and positive rings cancel under nonzero fill. */
function area(ring: Pt[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!, q = ring[(i + 1) % ring.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** One pen stroke: forward along one nib corner, back along the other. */
function nibRing(centre: Pt[]): Pt[] {
  const left = centre.map((p) => slant({ x: p.x + NIB.x, y: p.y + NIB.y }));
  const right = centre.map((p) => slant({ x: p.x - NIB.x, y: p.y - NIB.y })).reverse();
  const ring = [...left, ...right];
  // Wound the same way as every other ring, so overlaps add rather than cancel.
  return area(ring) < 0 ? ring.reverse() : ring;
}

/**
 * The letter, as one ring per stroke.
 *
 * One continuous ring through the vertex looked right and was not: offsetting
 * a corner makes the inner side of it cross itself, that little loop winds
 * against the rest, and nonzero fill subtracts it. The result was a notch cut
 * out of the point exactly where the two strokes meet.
 *
 * Separate rings for the down-stroke and the up-stroke overlap there instead,
 * and overlap under nonzero is union. The outer corner is untouched either
 * way, because both strokes share the same nib edge at the vertex, so the
 * point below the baseline stays a point.
 */
function nibOutline(rings: Pt[][]): string {
  return rings
    .map((ring) =>
      "M" + ring.map((p, i) => `${i ? "L" : ""}${fmt(p.x)} ${fmt(p.y)}`).join(" ") + " Z",
    )
    .join(" ");
}

/* ── The letter ───────────────────────────────────────────────────────── */

/**
 * The V's skeleton, without flourishes.
 *
 * Both strokes bow very slightly outward. A ruled V is a diagram; the bow is
 * most of what makes this read as written. The vertex is a short arc rather
 * than a corner, because a nib pivoting through a turn leaves one.
 */
const STEM: Cubic[] = [
  // Down-stroke. Across the nib, so this is the thick one. Bowed a little to
  // the left: a ruled line reads as a diagram, the bow reads as a hand.
  [pt(16, 9), pt(28.7, 39), pt(43.3, 70), pt(60, 100)],
  // Up-stroke. The centreline turns a true corner here rather than an arc.
  // The offset outline self-intersects on the inside of that corner, and
  // nonzero fill resolves it to the sharp outer point a nib actually leaves.
  // The arc this replaced was narrower than the stroke was wide, so the pen
  // swallowed it and left a rounded blob where the point should be.
  [pt(60, 100), pt(73.5, 70), pt(85.5, 40), pt(96, 10)],
];

/**
 * Entry flourish, top left.
 *
 * The angle matters more than the length. A stroke running along the nib has
 * no width at all, and the first entry left at 49 degrees sat within a degree
 * or two of the nib's own 45, so it pinched to nothing and the flourish broke
 * away from the letter as a floating wedge. Entering at about 27 degrees
 * keeps it tapered without letting it vanish.
 */
const ENTRY: Record<string, Cubic[]> = {
  none: [],
  short: [[pt(-2, 18), pt(4, 14), pt(10, 10), pt(16, 9)]],
  long: [
    [pt(-26, 28), pt(-18, 24), pt(-10, 20), pt(-2, 18)],
    [pt(-2, 18), pt(4, 14), pt(10, 10), pt(16, 9)],
  ],
};

/**
 * Exit, top right. Restrained: the pen lifts rather than swings.
 *
 * It climbs rather than flattening to the right, for the same reason as the
 * entry. The up-stroke arrives at about 68 degrees, and a flourish flattening
 * towards horizontal has to pass through 45, where the width is zero: the
 * first one did, and separated into a detached leaf above the arm. Staying
 * above 70 degrees keeps it one continuous stroke. The long variant is the
 * short one carried further along the same path, so the variants differ in
 * length and in nothing else.
 */
const EXIT: Record<string, Cubic[]> = {
  none: [],
  short: [[pt(96, 10), pt(99, 5), pt(101, 1), pt(103, -4)]],
  long: [
    [pt(96, 10), pt(99, 5), pt(101, 1), pt(103, -4)],
    [pt(103, -4), pt(104, -7), pt(104.5, -9), pt(105, -12)],
  ],
};

export type Variant = "none" | "short" | "long";
export const VARIANTS: Variant[] = ["none", "short", "long"];

/** Entry and down-stroke, then up-stroke and exit. Two pen strokes, as written. */
function strokes(variant: Variant): Pt[][] {
  return [
    sample([...ENTRY[variant]!, STEM[0]!]),
    sample([STEM[1]!, ...EXIT[variant]!]),
  ];
}

/** The filled outline, as the rings the fill is actually made of. */
export function markRings(variant: Variant): Pt[][] {
  return strokes(variant).map(nibRing);
}

/** The outline, and the box it needs. */
export function markPath(variant: Variant): { d: string; box: { x: number; y: number; w: number; h: number } } {
  const rings = markRings(variant);
  const d = nibOutline(rings);
  const pts = rings.flat();
  const pad = 2;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { d, box: { x, y, w: Math.max(...xs) - x + pad, h: Math.max(...ys) - y + pad } };
}

/**
 * The rightmost ink on one horizontal scanline, or null where there is none.
 *
 * This is what a letter set beside the V has to be spaced against. The
 * bounding box cannot answer it: the box's right edge is wherever the exit
 * flourish happens to end, which is in the air above the writing line and
 * nowhere near the height a following lowercase letter occupies. Below the
 * flourish the three variants are the same letter, so this returns the same
 * number for all three on every scanline the word beside it lives on, which is
 * why one rule can space all three correctly and one `GAP` could not.
 *
 * Computed by intersecting the scanline with the outline rather than by
 * sampling the path, so it is exact for the polygon the renderer fills.
 */
export function rightEdgeAt(variant: Variant, y: number): number | null {
  let best = -Infinity;
  for (const ring of markRings(variant)) {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!, q = ring[(i + 1) % ring.length]!;
      // Half-open in y, so a vertex exactly on the scanline counts once.
      if ((p.y <= y && q.y > y) || (q.y <= y && p.y > y)) {
        best = Math.max(best, p.x + ((y - p.y) / (q.y - p.y)) * (q.x - p.x));
      }
    }
  }
  return best === -Infinity ? null : best;
}

/** Where the baseline sits inside that box, for aligning typeset letters to it. */
export function baselineIn(variant: Variant): number {
  return BASELINE - markPath(variant).box.y;
}

/** Measured thick and thin, so the contrast is a number and not an impression. */
export function contrast(): { thick: number; thin: number; ratio: number } {
  const n = Math.hypot(NIB.x, NIB.y) * 2;
  const width = (dx: number, dy: number) => {
    const L = Math.hypot(dx, dy);
    return Math.abs((dx / L) * (NIB.y / (n / 2)) - (dy / L) * (NIB.x / (n / 2))) * n;
  };
  const thick = width(58 - 28, 101 - 9);
  const thin = width(101 - 68, 10 - 102);
  return { thick, thin, ratio: thick / thin };
}

/* ── Assets ───────────────────────────────────────────────────────────── */

const INK = { light: "#0F2E2A", dark: "#4F8F7A" };

export function markSvg(variant: Variant, ground: "light" | "dark", size?: number): string {
  const { d, box } = markPath(variant);
  // Aspect from the emitted box, not the exact one, or the declared width and
  // the viewBox disagree and the renderer scales the letter to reconcile them.
  const vb = outward(box);
  const dim = size ? ` width="${size}" height="${Math.round((size * vb.h) / vb.w)}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${dim} viewBox="${viewBoxOf(vb)}" role="img" aria-label="Vidimus">
  <path d="${d}" fill="${INK[ground]}" fill-rule="nonzero"/>
</svg>`;
}

/** A square lockup for favicons: the V centred with even optical margin. */
export function faviconSvg(variant: Variant, ground: "light" | "dark", bg?: string): string {
  const { d, box } = markPath(variant);
  const side = Math.max(box.w, box.h) * 1.26;
  const ox = box.x - (side - box.w) / 2;
  const oy = box.y - (side - box.h) / 2;
  /**
   * Square, and still containing. Rounding the origin and the extent outward
   * independently can leave the two sides a hundredth apart, which on a
   * favicon plate shows up as a rounded rectangle that is not quite a square,
   * so the larger of the two is taken for both.
   */
  const o = outward({ x: ox, y: oy, w: side, h: side });
  const s = Math.max(o.w, o.h);
  // The plate takes the viewBox's own numbers rather than its own rounding of
  // the same quantities, or it leaves a hairline of transparent at the edges.
  const plate = bg ? `\n  <rect x="${o.x}" y="${o.y}" width="${s}" height="${s}" rx="${fmt(s * 0.22)}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBoxOf({ ...o, w: s, h: s })}" role="img" aria-label="Vidimus">${plate}
  <path d="${d}" fill="${INK[ground]}" fill-rule="nonzero"/>
</svg>`;
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const c = contrast();
  console.log(`nib ${NIB_DEG}deg, width ${NIB_W}, slant ${SLANT_DEG}deg`);
  console.log(`thick ${c.thick.toFixed(1)}  thin ${c.thin.toFixed(1)}  contrast ${c.ratio.toFixed(2)}:1`);
  console.log(`thin at 16px: ${((c.thin / markPath("short").box.h) * 16).toFixed(2)}px`);

  for (const v of VARIANTS) {
    for (const g of ["light", "dark"] as const) {
      fs.writeFileSync(path.join(OUT, `v-${v}-${g}.svg`), markSvg(v, g));
      fs.writeFileSync(path.join(OUT, `favicon-${v}-${g}.svg`), faviconSvg(v, g));
    }
    const { box } = markPath(v);
    console.log(`  ${v.padEnd(6)} box ${box.w.toFixed(1)} x ${box.h.toFixed(1)}  baseline at ${baselineIn(v).toFixed(1)}`);
  }
  console.log(`\nwritten to ${path.relative(process.cwd(), OUT)}`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main();
