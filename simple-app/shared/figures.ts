/**
 * The two money figures this product reports, defined once.
 *
 * ── Why this file exists ───────────────────────────────────────────────────
 *
 * Both numbers were being computed in more than one place and labelled
 * differently in each, and one of them was typed into a marketing component by
 * hand. Typed figures are correct on the day they are written. The one on the
 * homepage happened to still be right when it was checked, which is luck
 * rather than a property of the arrangement.
 *
 * Worse than drift is ambiguity. "Exposure", "value at risk" and "conceded
 * value" had no single meaning across the Portfolio page, the monthly report
 * and the board pack, so a reader comparing two Zane documents could see two
 * different numbers for what looked like the same thing. Each figure now
 * carries its own one-line definition and that definition is printed next to
 * it everywhere it appears.
 *
 * ── The two ────────────────────────────────────────────────────────────────
 *
 *   valueAtRisk   Red only.        What is still wrong.
 *   concessions   Red and Amber.   What was given away on purpose.
 *
 * They overlap and are meant to: a Red clause that was accepted counts in
 * both. They answer different questions. Value at risk asks what the review
 * flagged and nobody has fixed; concessions asks what the business decided to
 * live with. Reporting either one alone has been the cause of an argument.
 */

export type Rag = "RED" | "AMBER" | "GREEN";

export interface FigureDefinition {
  /** Stable id, used as the key everywhere the figure is reported. */
  id: "valueAtRisk" | "concessions";
  /** The heading a reader sees. The same words on every surface. */
  label: string;
  /** One line, printed under the figure. Not marketing: the actual rule. */
  definition: string;
}

export const FIGURES: Record<FigureDefinition["id"], FigureDefinition> = {
  valueAtRisk: {
    id: "valueAtRisk",
    label: "Value at risk",
    definition:
      "Total value of contracts carrying at least one clause the review flagged Red.",
  },
  concessions: {
    id: "concessions",
    label: "Conceded value",
    definition:
      "Total value of contracts where a clause flagged Red or Amber was accepted anyway.",
  },
};

/** One contract's worth of input. Deliberately the smallest shape that works. */
export interface FigureRow {
  /** Anything that identifies the contract uniquely within the set. */
  id: string;
  /** The contract's value. Missing or zero contributes nothing. */
  value: number | null | undefined;
  /** One entry per reviewed clause on that contract. */
  clauses: Array<{
    rag: Rag | string;
    /** True when a human accepted the clause as drafted. */
    accepted: boolean;
  }>;
}

export interface FigureResult {
  /** The money. */
  value: number;
  /** How many contracts contributed, which is what a reader asks next. */
  contracts: number;
  /** How many clauses caused it, which is not the same number. */
  clauses: number;
}

export interface Figures {
  valueAtRisk: FigureResult;
  concessions: FigureResult;
}

const up = (s: string) => String(s ?? "").toUpperCase();

/**
 * Both figures from one pass.
 *
 * A contract is counted once however many of its clauses qualify, because the
 * figure is a contract value and counting it twice would double money that
 * exists once. The clause count is reported separately for the same reason:
 * "7 clauses across 7 contracts" and "7 clauses across 3 contracts" are
 * different situations and the money alone cannot tell them apart.
 */
export function computeFigures(rows: FigureRow[]): Figures {
  const tally = (match: (c: FigureRow["clauses"][number]) => boolean): FigureResult => {
    const contracts = new Map<string, number>();
    let clauses = 0;
    for (const row of rows) {
      const hits = row.clauses.filter(match);
      if (hits.length === 0) continue;
      clauses += hits.length;
      contracts.set(row.id, Number(row.value) || 0);
    }
    // forEach rather than for..of over .values(): the tsconfig target here
    // does not allow iterating a Map iterator without downlevelIteration.
    let value = 0;
    contracts.forEach((v) => {
      value += v;
    });
    return { value, contracts: contracts.size, clauses };
  };

  return {
    // Red, whatever was decided about it. Still wrong is still wrong.
    valueAtRisk: tally((c) => up(c.rag) === "RED"),
    // Red or Amber, and somebody accepted it. The deliberate half.
    concessions: tally((c) => (up(c.rag) === "RED" || up(c.rag) === "AMBER") && c.accepted),
  };
}

/** Formats a figure the one way, so two surfaces cannot round differently. */
export function money(v: number): string {
  if (!isFinite(v) || v <= 0) return "£0";
  return "£" + Math.round(v).toLocaleString("en-GB");
}
