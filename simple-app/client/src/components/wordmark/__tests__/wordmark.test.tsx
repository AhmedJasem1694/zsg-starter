/**
 * The app's wordmark is the one in the brand assets.
 *
 * `VidimusWordmark.tsx` holds a pasted copy of the generated outline, because
 * `client/src` is bundled and `scripts/` is not. A pasted copy drifts, so this
 * re-derives every baked constant from the generator and fails when the two
 * disagree, printing the values to paste.
 *
 * It also checks the kerning as an outcome rather than as a copied number: the
 * closest approach between the letter and the word, measured off the outline,
 * against the word's own narrowest neck. That is the assertion that would have
 * caught the defect this file was written for. The component spaced the word
 * with `V_W + GAP`, a letter width plus a gap, which left 29.25 units of white
 * against 6.25 inside "idimus" itself, so the mark read as two words at every
 * size it appeared at. Both numbers were self-consistent and neither was wrong
 * on its own, which is why only a measurement finds it.
 */

import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  markPath,
  markSvg,
  rightEdgeAt,
  baselineIn,
  VARIANTS,
  type Variant,
} from "../../../../../scripts/make-vidimus-mark";
import { textAnchor, wordmarkSvg, KERNING } from "../../../../../scripts/make-vidimus-assets";
import { GEOMETRY, VidimusWordmark } from "../VidimusWordmark";
import { Wordmark } from "../index";

/** The flourish the app draws. The other two are for surfaces with room. */
const APP_VARIANT = "none" as const;

afterEach(cleanup);

describe("the baked geometry matches the generator", () => {
  it("draws the generated outline", () => {
    const { d } = markPath(APP_VARIANT);
    expect(
      GEOMETRY.V_PATH,
      `the outline has been regenerated. Paste markPath("${APP_VARIANT}").d into V_PATH`,
    ).toBe(d);
  });

  /**
   * The baked constants are the exact geometry rounded to the hundredth, and
   * the direction is load-bearing: an SVG clips to its viewport, so a box may
   * be rounded outward and may not be rounded inward. Checked as containment
   * rather than as equality to two decimal places, because `toFixed` rounds to
   * nearest and nearest is wrong half the time.
   */
  const GRID = 0.01;

  it("uses the generated box, rounded outward", () => {
    const { box } = markPath(APP_VARIANT);
    const covers = (baked: number, exact: number, edge: string) => {
      expect(baked, `${edge} rounded inward, which clips ink`).toBeLessThanOrEqual(exact);
      expect(baked, `${edge} rounded out by more than the grid`).toBeGreaterThan(exact - GRID);
    };
    covers(GEOMETRY.MARK.x, box.x, "left");
    covers(GEOMETRY.MARK.y, box.y, "top");
    covers(-(GEOMETRY.MARK.x + GEOMETRY.MARK.w), -(box.x + box.w), "right");
    covers(-(GEOMETRY.MARK.y + GEOMETRY.MARK.h), -(box.y + box.h), "bottom");
  });

  it("uses the generated lockup width, rounded outward", () => {
    // Same expression as `wordmarkSvg`: the wider of the flourish and the word,
    // because an SVG clips to its viewport and the last letter is the casualty.
    const { box } = markPath(APP_VARIANT);
    const w = Math.max(box.x + box.w, textAnchor(APP_VARIANT) + KERNING.WORD_W) - box.x;
    const right = GEOMETRY.MARK.x + GEOMETRY.FULL_W;
    expect(right, "the lockup is narrower than the generated one").toBeGreaterThanOrEqual(box.x + w);
    expect(right).toBeLessThan(box.x + w + GRID * 2);
  });

  it("sets the word from the generated anchor", () => {
    expect(
      GEOMETRY.ANCHOR,
      `the kerning has been recomputed. textAnchor("${APP_VARIANT}") is now ${textAnchor(APP_VARIANT)}`,
    ).toBe(+textAnchor(APP_VARIANT).toFixed(2));
  });

  it("is set at the size and tracking the kerning was measured at", () => {
    // Every number in KERN is a fact about Fraunces at this size with this
    // tracking. Change either and the anchor is a measurement of nothing.
    expect(GEOMETRY.TYPE_SIZE).toBe(KERNING.TYPE_SIZE);
    expect(GEOMETRY.TRACKING).toBe(KERNING.TRACKING);
  });

  it("puts the word on the writing line", () => {
    const { box } = markPath(APP_VARIANT);
    expect(box.y + baselineIn(APP_VARIANT)).toBe(GEOMETRY.BASELINE);
  });
});

describe("the kerning", () => {
  /**
   * The narrowest white between the letter and the word, in the generator's
   * units, measured off the filled outline on the scanlines where the i could
   * come closest to the rising arm.
   */
  const closestApproach = (anchor: number, variant: Variant = APP_VARIANT) =>
    Math.min(
      ...KERNING.iLeft.map(([y, left]) => {
        const edge = rightEdgeAt(variant, y);
        return edge === null ? Infinity : anchor + left - edge;
      }),
    );

  it("spaces the word to the word's own rhythm", () => {
    // The point of the whole exercise: V-to-i equals i-to-d, so the lockup
    // reads as one word. Tolerance covers only the rounding of ANCHOR to 2dp.
    expect(closestApproach(GEOMETRY.ANCHOR)).toBeCloseTo(KERNING.iToD, 1);
  });

  it("tucks the word under the arm rather than beside it", () => {
    // A gap, however well chosen, cannot produce this: the word starts to the
    // left of where the letter's ink ends. If this ever goes false the lockup
    // has gone back to being two things placed next to each other.
    const { box } = markPath(APP_VARIANT);
    expect(GEOMETRY.ANCHOR).toBeLessThan(box.x + box.w);
  });

  it("rejects spacing the word off the bounding box", () => {
    /**
     * Guards the guard: `closestApproach` has to be able to fail, or the test
     * above passes on any anchor at all.
     *
     * The anchor fed in here is the generator's own superseded rule,
     * `box.x + box.w + 26`, which spaces the word off the right edge of the
     * letter's box. That edge is the tip of the exit flourish, in the air above
     * the writing line, so the rule put 54.6 units of white where the word's
     * own rhythm is 6.13.
     *
     * Not the component's old `V_W + GAP` of 78, which would be the obvious
     * thing to assert and would be meaningless: 62 and 16 described a different
     * letter in a different coordinate space, where the whole mark was 62 units
     * wide against this one's 103. Feeding 78 to this outline measures nothing
     * and reports a confident number for it, which is worse than not testing.
     */
    const { box } = markPath(APP_VARIANT);
    const was = closestApproach(box.x + box.w + 26);
    expect(was).toBeGreaterThan(KERNING.iToD * 4);
    // 54.65. The generator's comment says 54.6, which is the same measurement
    // reported to the tenth; the value sits on the rounding boundary, so do not
    // assert it at one decimal place and do not read the two as disagreeing.
    expect(was).toBeCloseTo(54.65, 2);
  });

  it("is one number for all three flourishes", () => {
    // Which is what makes a single baked constant legitimate rather than a
    // convenient approximation: below the flourish every variant is the same
    // stroke, so the app and the assets cannot disagree about the spacing.
    const anchors = new Set(VARIANTS.map((v) => +textAnchor(v).toFixed(4)));
    expect(Array.from(anchors)).toHaveLength(1);
    for (const v of VARIANTS) {
      expect(closestApproach(GEOMETRY.ANCHOR, v)).toBeCloseTo(KERNING.iToD, 1);
    }
  });
});

describe("what the component actually renders", () => {
  /** The artefact, not the intention: read the attributes off the DOM. */
  const draw = (props: Parameters<typeof VidimusWordmark>[0] = {}) => {
    const { container } = render(<VidimusWordmark {...props} />);
    const svg = container.querySelector("svg")!;
    return {
      svg,
      path: container.querySelector("path")!,
      text: container.querySelector("text"),
    };
  };

  it("renders the generated outline as a fill", () => {
    const { path } = draw();
    expect(path.getAttribute("d")).toBe(markPath(APP_VARIANT).d);
    // It was a stroked three-point polyline of constant width. A nib has no
    // constant width, which is the entire source of the thick-to-thin contrast.
    expect(path.getAttribute("stroke")).toBeNull();
    expect(path.getAttribute("fill-rule")).toBe("nonzero");
  });

  it("sets the word at the kerned anchor", () => {
    const { text } = draw();
    expect(text?.getAttribute("x")).toBe(String(GEOMETRY.ANCHOR));
    expect(text?.textContent).toBe("idimus");
  });

  it("uses the same viewport as the shipped asset, to the character", () => {
    /**
     * The strongest form of this file's claim, and only true since the
     * generator stopped rounding viewports to nearest: the component and the
     * SVG in `client/public/brand` now describe the same box with the same
     * string, rather than two roundings of one box that agreed to within a
     * hundredth. Compared as text, because that is what both ship as.
     */
    const viewBoxOf = (svg: string) => /viewBox="([^"]+)"/.exec(svg)![1];
    expect(draw().svg.getAttribute("viewBox")).toBe(viewBoxOf(wordmarkSvg(APP_VARIANT, "light")));
    expect(draw({ variant: "mark" }).svg.getAttribute("viewBox")).toBe(
      viewBoxOf(markSvg(APP_VARIANT, "light")),
    );
  });

  it("fits the whole lockup inside the viewport", () => {
    // The last letter of "idimus" has been clipped twice now, both times by a
    // viewBox narrower than the word it had to hold.
    const { svg } = draw();
    const [x, , w] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(x! + w!).toBeGreaterThanOrEqual(GEOMETRY.ANCHOR + KERNING.WORD_W);
  });

  it("scales on height, so the word does not resize when the letter is alone", () => {
    for (const size of [24, 32, 48] as const) {
      const full = draw({ size });
      const mark = draw({ size, variant: "mark" });
      expect(full.svg.getAttribute("height")).toBe(String(size));
      expect(mark.svg.getAttribute("height")).toBe(String(size));
      // Same scale factor, so one viewBox height for both.
      for (const el of [full.svg, mark.svg]) {
        expect(el.getAttribute("viewBox")!.split(" ")[3]).toBe(String(GEOMETRY.MARK.h));
      }
    }
  });

  it("names no colour of its own", () => {
    for (const light of [undefined, true, false]) {
      const { path, text } = draw({ light });
      for (const value of [path.getAttribute("fill"), text!.getAttribute("fill")]) {
        expect(value, `${value} is a literal, not a theme variable`).toMatch(/^var\(--[a-z-]+\)$/);
      }
    }
  });

  it("stays reachable by its accessible name", () => {
    render(<VidimusWordmark />);
    expect(screen.getByRole("img", { name: "Vidimus" })).toBeTruthy();
  });
});

describe("the legal brand", () => {
  it("does not render this mark", () => {
    // No `window.__BRAND__` in this environment, so `brand()` falls back to the
    // legal brand and the dispatcher must reach ZaneLogo. This file changed the
    // business mark only; the guarantee is that it could not have done more.
    const { container } = render(<Wordmark />);
    for (const path of Array.from(container.querySelectorAll("path"))) {
      expect(path.getAttribute("d")).not.toBe(GEOMETRY.V_PATH);
    }
    expect(container.querySelector("text")).toBeNull();
  });
});
