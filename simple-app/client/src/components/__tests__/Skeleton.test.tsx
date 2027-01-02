/**
 * A placeholder is for the eye, and the eye only.
 *
 * The failure this guards against is the one that makes skeletons worse than
 * the text they replaced: eight shimmering divs with no text in them, each one
 * a node a screen reader dutifully walks into and finds nothing in. The
 * blocks are therefore `aria-hidden` and the container says the one sentence,
 * which is the opposite arrangement from the "Loading approvals…" line these
 * replaced, where the text was the only thing present and it was visual.
 */

import fs from "fs";
import path from "path";
import { render, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Skeleton, SkeletonList } from "../Skeleton";

afterEach(cleanup);

describe("what a screen reader is given", () => {
  it("says one sentence, naming what is loading", () => {
    const { getByRole } = render(<SkeletonList rows={4} label="Loading approvals" />);
    const status = getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    // "Loading approvals", not "Loading": the reader may have three panes open.
    expect(status.textContent).toBe("Loading approvals");
  });

  it("hides every block, so the sentence is all there is to read", () => {
    const { container, getByRole } = render(<SkeletonList rows={4} label="Loading approvals" />);
    const blocks = Array.from(container.querySelectorAll(".skeleton"));
    expect(blocks.length).toBeGreaterThan(0);
    for (const b of blocks) expect(b.getAttribute("aria-hidden")).toBe("true");
    expect(getByRole("status").textContent).toBe("Loading approvals");
  });

  it("draws the number of rows asked for", () => {
    const { container } = render(<SkeletonList rows={6} label="Loading" />);
    // Four blocks per row shape, so count rows by their wrapper instead.
    expect(container.querySelectorAll(".border-line").length).toBe(6);
  });
});

describe("the shapes", () => {
  it("varies the widths, so it does not read as a broken table", () => {
    const { container } = render(<SkeletonList rows={5} label="Loading" />);
    const widths = Array.from(container.querySelectorAll<HTMLElement>(".skeleton"))
      .map((b) => b.style.width)
      .filter((w) => w.endsWith("%"));
    expect(new Set(widths).size).toBeGreaterThan(1);
  });

  it("is deterministic, so a capture of it is reproducible", () => {
    // Widths come from the row index, not from Math.random. A skeleton that
    // reflows every paint cannot be screenshot-tested and flickers in place.
    const a = render(<SkeletonList rows={5} label="Loading" />).container.innerHTML;
    cleanup();
    const b = render(<SkeletonList rows={5} label="Loading" />).container.innerHTML;
    expect(a).toBe(b);
  });

  it("carries the class the stylesheet shimmers", () => {
    const { container } = render(<Skeleton width={40} height={12} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("skeleton");
    expect(el.style.width).toBe("40px");
  });
});

describe("the screens that were using text", () => {
  /**
   * The four screens this work was for. A "Loading …" line is not wrong in
   * itself, but on a list it looks like an arrived-and-empty state, which is
   * the same picture an empty queue gives, and it is one line tall where the
   * content is not, so the page jumps when the query lands.
   */
  const SCREENS = ["pages/Approvals.tsx", "pages/Patterns.tsx", "pages/Portfolio.tsx"];
  const SRC = path.resolve(import.meta.dirname, "../..");

  it.each(SCREENS)("%s shows a shape rather than a sentence", (rel) => {
    const src = fs.readFileSync(path.join(SRC, rel), "utf8");
    expect(src, `${rel} still renders a Loading… line`).not.toMatch(/>\s*Loading [a-z]+…/);
    expect(src, `${rel} does not use SkeletonList`).toContain("SkeletonList");
  });
});
