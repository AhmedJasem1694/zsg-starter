/**
 * The Vidimus wordmark.
 *
 * The word in Fraunces, lowercase, tracking -0.02em, with the v drawn as a
 * single stroke rather than set as a glyph.
 *
 * ── On the v ───────────────────────────────────────────────────────────────
 *
 * It has to read as a tick without being one. A tick is two strokes of
 * unequal length meeting low and to the left; a v is two strokes of equal
 * length meeting at the centre. The drawn form here sits between them: the
 * vertex is at 38% rather than 50%, and the right arm rises above the left
 * and above the x-height of the word beside it. At a glance it reads as a
 * mark of approval. Read as a letter it is still a v, because both arms are
 * present and the asymmetry is slight.
 *
 * What it is deliberately not: a checkmark, a shield, a seal, and above all
 * not an eye. "Vidimus" means "we have seen", and an eye is the obvious and
 * wrong move: it says surveillance, which is the opposite of what a record of
 * your own decisions is for.
 *
 * ── Colour ────────────────────────────────────────────────────────────────
 *
 * The v stroke is the accent, which is the one place it may appear without
 * counting against the one-per-screen rule: it is the mark, not a highlight.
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
 * Geometry, in a 100-unit-tall box so every size is one scale factor.
 *
 * The v occupies the leading 62 units; the word starts after it with a gap
 * that is optically rather than mathematically even, because a v leans away
 * from what follows it and a mathematically equal gap reads as too wide.
 */
const VIEW_H = 100;
const V_W = 62;
const GAP = 16;
/**
 * Measured, not estimated. "idimus" in Fraunces at 96 units with -0.02em
 * tracking has a bounding box 245.1 units wide; this was 232, so the viewBox
 * ended 13 units early and an SVG clips to its viewport, which cut the right
 * half of the final s off on every screen the mark appeared on. Five units of
 * margin for the side bearing and for a fallback face being set slightly wider.
 */
const WORD_W = 250;
const VIEW_W = V_W + GAP + WORD_W;

/**
 * The single stroke. Left arm starts below the cap line, right arm rises
 * above it, vertex off-centre: a v that carries the gesture of a tick.
 */
const V_PATH = `M 4 14 L ${V_W * 0.38} 92 L ${V_W - 2} 4`;

export function VidimusWordmark({
  size = 32,
  variant = "full",
  className = "",
  title,
  light,
}: WordmarkProps) {
  const labelId = useId();
  const scale = size / VIEW_H;
  const width = variant === "mark" ? V_W * scale : VIEW_W * scale;

  // Every pair comes from the theme, so this file names no colour.
  const ink =
    light === undefined ? "var(--text)" : light ? "var(--band-deep-ink)" : "var(--band-page-ink)";
  const accent = light === true ? "var(--mark-accent-deep)" : "var(--accent-ink)";

  return (
    <svg
      width={width}
      height={size}
      viewBox={`0 0 ${variant === "mark" ? V_W : VIEW_W} ${VIEW_H}`}
      fill="none"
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
           here made the stroke invalid and the v silently vanished. */
        stroke={accent}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {variant === "full" && (
        <text
          x={V_W + GAP}
          y={88}
          fill={ink}
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "96px",
            fontWeight: 500,
            letterSpacing: "-0.02em",
          }}
        >
          idimus
        </text>
      )}
    </svg>
  );
}
