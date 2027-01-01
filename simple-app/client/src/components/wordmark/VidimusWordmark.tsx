/**
 * The Vidimus wordmark.
 *
 * The word in Fraunces, lowercase, tracking -0.02em, with the v drawn as a
 * broad-nib letter rather than set as a glyph.
 *
 * ── On the v ───────────────────────────────────────────────────────────────
 *
 * Written, not drawn: a flat nib held at 45 degrees, pulled down and then up,
 * so the down-stroke is thick and the up-stroke thin because of the angle the
 * pen is held at and not because two different widths were chosen. The letter
 * slants 8 degrees and its point dips just below the baseline.
 *
 * What it is deliberately not: a checkmark, a shield, a seal, and above all
 * not an eye. "Vidimus" means "we have seen", and an eye is the obvious and
 * wrong move: it says surveillance, which is the opposite of what a record of
 * your own decisions is for.
 *
 * ── The geometry is generated, and this file is a copy of it ──────────────
 *
 * The outline below is `markPath("none").d` from `scripts/make-vidimus-mark.ts`,
 * which is the same generator the favicons, the OG image and the brand sheet
 * are built from. It is pasted rather than imported because `client/src` is
 * bundled and `scripts/` is not, and a logo that needs a build step to appear
 * is a logo that is missing on the first paint.
 *
 * A pasted copy drifts, so `__tests__/wordmark.test.tsx` re-derives every
 * constant below from the generator and fails when the two disagree, naming
 * the value to paste. Change the letter and run the test to find out what to
 * update here; there is no separate emit step to remember.
 *
 * ── Why the plain variant, when three were drawn ──────────────────────────
 *
 * The generator draws three flourishes: none, short, long. The app takes
 * `none`, and the other two are for the places that have room, which is the OG
 * image and the brand sheet.
 *
 * Two reasons, both about size. This mark renders at 24 to 48 pixels tall. The
 * short flourish adds 13 units of ascender to a 112-unit letter, so at 24px it
 * is a two-pixel hair that mushes into the row above it. And because an SVG is
 * scaled to fit its box, carrying that ascender costs the letters 13% of their
 * height to draw something that does not survive the resolution it is drawn at.
 *
 * ── Colour ────────────────────────────────────────────────────────────────
 *
 * The v is the accent, which is the one place it may appear without counting
 * against the one-per-screen rule: it is the mark, not a highlight.
 *
 * Which accent, and which ink, depends on the ground. The mark took --text
 * and --accent-ink unconditionally at first, and both are chosen to read on
 * paper: in the nav, which sits on the brown band, that painted #2A231C on
 * #6E5338 and the wordmark was very nearly invisible. A mark cannot work this
 * out for itself, because the band is set by whatever placed it, so the caller
 * says, with the same `light` prop ZaneLogo already took for the same reason.
 */

import { useId } from "react";

export interface WordmarkProps {
  /** Height of the mark in pixels. 24, 32 and 48 are the drawn sizes. */
  size?: 24 | 32 | 48;
  /** Word only, no mark. For tight spaces. */
  variant?: "full" | "mark";
  className?: string;
  /** Overrides the accessible name. Defaults to the brand name. */
  title?: string;
  /**
   * Which ground the mark is sitting on.
   *
   *   true       a deep band, whatever colour that brand's deep band is
   *   false      a paper band
   *   omitted    the page's own background
   *
   * The third case is not the same as either of the others and cannot be
   * written as one, which is the whole reason this is not a plain boolean.
   * `bg-background` is navy on Zane at 7% lightness and sand on Vidimus at
   * 89%, so any fixed boolean for a page using it is right on one brand and
   * inverted on the other. Omitting it takes --text and --accent-ink, which
   * each theme has already set to read on its own background.
   */
  light?: boolean;
}

/**
 * The letter's own box, in the generator's units. Not a round number and not
 * meant to be: it is the drawn outline's extent plus two units of padding, and
 * `y` is negative because the nib's corner on the entry stroke reaches above
 * the cap line.
 *
 * ── Every one of these is rounded outward, never to nearest ───────────────
 *
 * An SVG clips to its viewport, so a viewport constant rounded the wrong way
 * removes ink and a viewport constant rounded the right way costs a hundredth
 * of a unit of empty space. Those are not comparable risks, so `x` and `y`
 * round down and `w` and `h` round up, whatever is nearer.
 *
 * Written down because the first draft of this file did round to nearest, and
 * `h` and `FULL_W` both landed inward: the lockup's right edge came out at
 * 345.80 against the 345.81 the word needs. Harmless at that magnitude, since
 * WORD_W already carries seven units of margin, but it is the same arithmetic
 * that has clipped the final "s" off this wordmark twice.
 */
const MARK = { x: 17.11, y: -1.49, w: 103.22, h: 111.98 };

/**
 * The width of the whole lockup, letter and word, measured from `MARK.x`.
 *
 * Wider than the letter's box by less than the word is wide, because the word
 * starts underneath the letter's rising arm rather than after it. See ANCHOR.
 */
const FULL_W = 328.7;

/** The writing line, in the same units. The letter's point dips below it. */
const BASELINE = 100;

/**
 * Where "idimus" is set from.
 *
 * This is the kerning, and it is the whole reason this file was rewritten. It
 * was `V_W + GAP`, a 62-unit letter plus a 16-unit gap, which measured 29.25
 * units of white between the v and the i against 6.25 inside "idimus" itself:
 * four and a half times the word's own rhythm, so the mark read as two words.
 *
 * 97.81 is `textAnchor("none")` from `scripts/make-vidimus-assets.ts`, which
 * solves for the anchor that makes the closest approach between the letter and
 * the word equal the word's own narrowest neck, the 6.13 units between the i
 * and the d. Note it is *less* than `MARK.x + MARK.w`, which is 120.33: the
 * word tucks under the arm rather than standing clear of it, and that overlap
 * is what a gap can never express.
 *
 * The generator returns the same number for all three flourishes, to four
 * decimal places, because below the flourish every variant is the identical
 * stroke. The test asserts that, so this one constant cannot be right for the
 * app and wrong for the assets.
 */
const ANCHOR = 97.81;

/** The size and tracking every kerning number above is a measurement at. */
const TYPE_SIZE = 94;
const TRACKING = "-0.02em";

/** `markPath("none").d`. Generated; see the header. */
const V_PATH = "M38.47 0.51 L39 2.39 L39.54 4.27 L40.08 6.15 L40.62 8.03 L41.18 9.92 L41.73 11.81 L42.29 13.7 L42.86 15.59 L43.43 17.48 L44 19.38 L44.58 21.27 L45.17 23.17 L45.76 25.07 L46.35 26.97 L46.95 28.87 L47.56 30.77 L48.16 32.68 L48.78 34.58 L49.4 36.49 L50.02 38.39 L50.65 40.3 L51.29 42.2 L51.93 44.11 L52.57 46.01 L53.22 47.92 L53.88 49.83 L54.54 51.73 L55.21 53.64 L55.88 55.54 L56.55 57.45 L57.24 59.35 L57.92 61.26 L58.62 63.16 L59.31 65.06 L60.02 66.96 L60.73 68.86 L61.44 70.76 L62.16 72.65 L62.89 74.55 L63.62 76.44 L64.36 78.33 L65.1 80.22 L65.85 82.11 L66.6 84 L67.36 85.88 L68.13 87.76 L68.9 89.64 L69.68 91.51 L50.32 108.49 L49.54 106.61 L48.77 104.73 L48.01 102.85 L47.25 100.97 L46.49 99.08 L45.74 97.19 L45 95.3 L44.26 93.41 L43.53 91.52 L42.81 89.62 L42.09 87.73 L41.37 85.83 L40.66 83.93 L39.96 82.03 L39.26 80.13 L38.57 78.23 L37.88 76.32 L37.2 74.42 L36.52 72.51 L35.85 70.61 L35.18 68.7 L34.52 66.8 L33.87 64.89 L33.22 62.99 L32.57 61.08 L31.93 59.17 L31.3 57.27 L30.67 55.36 L30.04 53.46 L29.42 51.55 L28.81 49.65 L28.2 47.74 L27.6 45.84 L27 43.94 L26.4 42.04 L25.81 40.14 L25.23 38.24 L24.65 36.35 L24.07 34.45 L23.5 32.56 L22.94 30.67 L22.38 28.78 L21.82 26.89 L21.27 25 L20.72 23.12 L20.18 21.24 L19.64 19.36 L19.11 17.49 Z M50.32 108.49 L51.43 106.61 L52.53 104.74 L53.63 102.86 L54.72 100.99 L55.81 99.11 L56.9 97.24 L57.98 95.36 L59.06 93.49 L60.13 91.61 L61.2 89.74 L62.27 87.86 L63.33 85.99 L64.39 84.11 L65.44 82.24 L66.49 80.36 L67.54 78.49 L68.58 76.61 L69.62 74.74 L70.66 72.86 L71.69 70.99 L72.71 69.11 L73.74 67.24 L74.76 65.36 L75.77 63.49 L76.78 61.61 L77.79 59.74 L78.79 57.86 L79.79 55.99 L80.79 54.11 L81.78 52.24 L82.77 50.36 L83.75 48.49 L84.73 46.61 L85.71 44.74 L86.68 42.86 L87.65 40.99 L88.62 39.11 L89.58 37.24 L90.53 35.36 L91.49 33.49 L92.44 31.61 L93.38 29.74 L94.32 27.86 L95.26 25.99 L96.19 24.11 L97.12 22.24 L98.05 20.36 L98.97 18.49 L118.33 1.51 L117.4 3.39 L116.48 5.26 L115.55 7.14 L114.62 9.01 L113.68 10.89 L112.74 12.76 L111.79 14.64 L110.84 16.51 L109.89 18.39 L108.93 20.26 L107.97 22.14 L107.01 24.01 L106.04 25.89 L105.07 27.76 L104.09 29.64 L103.11 31.51 L102.13 33.39 L101.14 35.26 L100.15 37.14 L99.15 39.01 L98.15 40.89 L97.15 42.76 L96.14 44.64 L95.13 46.51 L94.11 48.39 L93.09 50.26 L92.07 52.14 L91.04 54.01 L90.01 55.89 L88.98 57.76 L87.94 59.64 L86.89 61.51 L85.85 63.39 L84.8 65.26 L83.74 67.14 L82.68 69.01 L81.62 70.89 L80.56 72.76 L79.48 74.64 L78.41 76.51 L77.33 78.39 L76.25 80.26 L75.17 82.14 L74.08 84.01 L72.98 85.89 L71.88 87.76 L70.78 89.64 L69.68 91.51 Z";

/** Exported for the drift test, which has no business reading a component's DOM. */
export const GEOMETRY = { MARK, FULL_W, BASELINE, ANCHOR, TYPE_SIZE, TRACKING, V_PATH };

export function VidimusWordmark({
  size = 32,
  variant = "full",
  className = "",
  title,
  light,
}: WordmarkProps) {
  const labelId = useId();
  // Scaled on height, so `size` means the same thing for both variants and the
  // word does not change size when the letter is shown on its own.
  const w = variant === "mark" ? MARK.w : FULL_W;
  const width = Math.round(((size * w) / MARK.h) * 100) / 100;

  // Every pair comes from the theme, so this file names no colour.
  const ink =
    light === undefined ? "var(--text)" : light ? "var(--band-deep-ink)" : "var(--band-page-ink)";
  const accent = light === true ? "var(--mark-accent-deep)" : "var(--accent-ink)";

  return (
    <svg
      width={width}
      height={size}
      viewBox={`${MARK.x} ${MARK.y} ${w} ${MARK.h}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-labelledby={labelId}
      className={className}
    >
      <title id={labelId}>{title ?? "Vidimus"}</title>
      <path
        d={V_PATH}
        /* A theme variable, never --accent: that one is an HSL triple for
           Tailwind's hsl() wrapper and is not a paintable colour. Using it
           here made the fill invalid and the v silently vanished. */
        fill={accent}
        /* The outline is two overlapping rings, one per pen stroke, each wound
           the same way by the generator. Nonzero fills the overlap; evenodd
           would punch a hole where the two strokes cross at the point. */
        fillRule="nonzero"
      />
      {variant === "full" && (
        <text
          x={ANCHOR}
          y={BASELINE}
          fill={ink}
          style={{
            fontFamily: "var(--font-display)",
            fontSize: `${TYPE_SIZE}px`,
            fontWeight: 500,
            letterSpacing: TRACKING,
          }}
        >
          idimus
        </text>
      )}
    </svg>
  );
}
