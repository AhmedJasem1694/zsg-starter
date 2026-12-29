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
 * The v stroke is bottle green on both themes, which is the one place the
 * accent is allowed to appear without counting against the one-per-screen
 * rule: it is the mark, not a highlight. The rest of the word takes --text,
 * so it is ink on sand and paper on brown without the component knowing which.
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
const WORD_W = 232;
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
}: WordmarkProps) {
  const labelId = useId();
  const scale = size / VIEW_H;
  const width = variant === "mark" ? V_W * scale : VIEW_W * scale;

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
        /* --accent-ink, not --accent: the latter is an HSL triple for
           Tailwind's hsl() wrapper and is not a paintable colour. Using it
           here made the stroke invalid and the v silently vanished. */
        stroke="var(--accent-ink)"
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {variant === "full" && (
        <text
          x={V_W + GAP}
          y={88}
          fill="var(--text)"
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
