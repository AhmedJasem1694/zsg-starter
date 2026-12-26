/**
 * The two named figures, and the rule that no figure is ever typed in.
 *
 * The second half is the part that earns its keep. £1,062,000 sat in a
 * marketing component for weeks. It was *correct* — it still matched the seed
 * when it was finally checked — which is exactly why nothing caught it: a
 * wrong number gets noticed, a right one that has stopped being derived does
 * not, until the seed changes and it quietly becomes a lie.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { FIGURES, computeFigures, money, type FigureRow } from "../figures";
import { DEMO_PATTERN, demoFigures, demoPatternFor } from "../demoSeed";

const rows: FigureRow[] = [
  // Red and accepted: counts in both figures.
  { id: "a", value: 100, clauses: [{ rag: "RED", accepted: true }] },
  // Red and not accepted: value at risk only.
  { id: "b", value: 200, clauses: [{ rag: "RED", accepted: false }] },
  // Amber and accepted: concessions only.
  { id: "c", value: 400, clauses: [{ rag: "AMBER", accepted: true }] },
  // Amber, not accepted: neither.
  { id: "d", value: 800, clauses: [{ rag: "AMBER", accepted: false }] },
  // Green: never counts, however it was decided.
  { id: "e", value: 1600, clauses: [{ rag: "GREEN", accepted: true }] },
];

describe("computeFigures", () => {
  it("counts Red for value at risk, whatever was decided about it", () => {
    expect(computeFigures(rows).valueAtRisk).toEqual({ value: 300, contracts: 2, clauses: 2 });
  });

  it("counts accepted Red and Amber for concessions", () => {
    expect(computeFigures(rows).concessions).toEqual({ value: 500, contracts: 2, clauses: 2 });
  });

  it("lets the two overlap, because they answer different questions", () => {
    /**
     * Contract "a" is Red and was accepted, so it is both still wrong and
     * deliberately given away. Making these mutually exclusive was considered
     * and is wrong: it would mean accepting a Red clause removed it from the
     * risk figure, which is the opposite of what should happen.
     */
    const only = computeFigures([rows[0]!]);
    expect(only.valueAtRisk.value).toBe(100);
    expect(only.concessions.value).toBe(100);
  });

  it("counts a contract once however many of its clauses qualify", () => {
    // Otherwise money that exists once is reported twice.
    const multi = computeFigures([
      {
        id: "x",
        value: 500,
        clauses: [
          { rag: "RED", accepted: true },
          { rag: "RED", accepted: true },
          { rag: "AMBER", accepted: true },
        ],
      },
    ]);
    expect(multi.valueAtRisk).toEqual({ value: 500, contracts: 1, clauses: 2 });
    expect(multi.concessions).toEqual({ value: 500, contracts: 1, clauses: 3 });
  });

  it("treats a missing value as nothing rather than NaN", () => {
    const r = computeFigures([
      { id: "n", value: null, clauses: [{ rag: "RED", accepted: true }] },
      { id: "u", value: undefined, clauses: [{ rag: "RED", accepted: true }] },
    ]);
    expect(r.valueAtRisk.value).toBe(0);
    expect(r.valueAtRisk.contracts).toBe(2);
  });

  it("is case-insensitive about the rag", () => {
    expect(computeFigures([{ id: "l", value: 10, clauses: [{ rag: "red", accepted: false }] }])
      .valueAtRisk.value).toBe(10);
  });
});

describe("the definitions", () => {
  it("gives each figure a label and a one-line rule", () => {
    for (const f of Object.values(FIGURES)) {
      expect(f.label).toBeTruthy();
      expect(f.definition).toMatch(/\.$/);
      // One line means one sentence. A paragraph under a number is not read.
      expect(f.definition.split(". ").length).toBeLessThanOrEqual(2);
    }
  });

  it("does not call the two the same thing", () => {
    expect(FIGURES.valueAtRisk.label).not.toBe(FIGURES.concessions.label);
    expect(FIGURES.valueAtRisk.definition).not.toBe(FIGURES.concessions.definition);
  });
});

describe("the demo figures", () => {
  it("reconcile with the seed's own assertion", () => {
    /**
     * scripts/seed-demo-portfolio.ts refuses to run unless its contracts total
     * 4,200,000 with 340,000 at risk across 4 contracts. That assertion and
     * this one are computed by different code from the same data, so agreeing
     * is evidence rather than a tautology.
     */
    const { valueAtRisk } = demoFigures();
    expect(valueAtRisk.value).toBe(340_000);
    expect(valueAtRisk.contracts).toBe(4);
  });

  it("produce the pattern the homepage card reports", () => {
    const { concessions } = demoPatternFor(
      DEMO_PATTERN.counterparty,
      DEMO_PATTERN.clauseCategory,
    );
    expect(concessions.contracts).toBe(4);
    expect(money(concessions.value)).toBe("£1,062,000");
  });
});

// ── No typed figures in copy ────────────────────────────────────────────────

const read = (p: string) => fs.readFileSync(path.resolve(import.meta.dirname, p), "utf8");

/** Block comments and line comments stripped: a comment is not copy. */
const code = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/**
 * A sterling figure. Deliberately narrow: it matches a currency symbol
 * followed by a digit, which is what a reader sees, and not a bare number,
 * which would flag every array index in the file.
 */
const STERLING = /£\s?[\d,.]*\d/g;

describe("no sterling figure is typed into copy", () => {
  /**
   * Homepage copy constants and the components that render them.
   *
   * Not the whole client: playbook templates legitimately carry insurance
   * minimums ("Professional Indemnity £5M+"), which are positions a customer
   * configures rather than figures this product computed, and the pricing
   * banner carries prices. Those are inputs and commercial terms. What must
   * never be typed is a number presented as something the product worked out.
   */
  const FILES = [
    "../../client/src/content/homepage.ts",
    "../../client/src/components/ProductProof.tsx",
    "../../client/src/components/landing/Hero.tsx",
    "../../client/src/components/landing/ProblemSection.tsx",
    "../../client/src/components/landing/ForFinanceSection.tsx",
    "../../client/src/components/landing/ForLegalSection.tsx",
    "../../client/src/components/landing/HowItWorksSection.tsx",
    "../../client/src/components/landing/SecuritySection.tsx",
    "../../client/src/components/landing/CtaSection.tsx",
    "../../client/src/components/landing/StartSection.tsx",
  ];

  it.each(FILES)("%s", (rel) => {
    const hits = code(read(rel)).match(STERLING) ?? [];
    expect(
      hits,
      `Typed sterling figure(s) in ${rel}: ${hits.join(", ")}. ` +
        `Compute it from shared/demoSeed.ts instead, the way PatternCard does. ` +
        `A figure that is right today and not derived is a figure that goes wrong silently.`,
    ).toEqual([]);
  });

  it("still finds one when there is one", () => {
    // Guards the guard: a regex that matches nothing passes every file.
    expect(code('const x = "£1,062,000";').match(STERLING)).toEqual(["£1,062,000"]);
    expect(code('// £1,062,000 in a comment').match(STERLING)).toBeNull();
  });
});
