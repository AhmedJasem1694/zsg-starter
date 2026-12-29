/**
 * The three figures, directly below the fold.
 *
 * Every number here is computed from the demo seed through shared/figures.ts.
 * None is typed. That is not a style preference: a figure typed into a
 * marketing component is correct on the day it is written and has no way of
 * staying correct, and this page already carried one of those for weeks.
 *
 * ── On the third figure ────────────────────────────────────────────────────
 *
 * It was specified as "signed outside authority" and it is not that, because
 * NOT_YET_CLAIMS.out-of-authority-detection forbids exactly that sentence:
 * nothing in this product inspects a signature against an authority limit,
 * and the entry says not to imply after-the-fact policing of who signed what.
 * What the product does do is route a contract to a named approver *before*
 * signature, which is ALLOWED_CLAIMS.escalation-routing. So the figure counts
 * that instead, and is labelled for what it counts.
 *
 * ── Typography ─────────────────────────────────────────────────────────────
 *
 * Figures are set in the display face at tabular numerals. Tabular matters
 * more here than anywhere else on the site: three money figures stacked in a
 * row with proportional digits do not align at the decimal, and the eye reads
 * the ragged edge as sloppiness before it reads the number.
 */

import { demoFigures } from "../../../../shared/demoSeed";
import { FIGURES, money, type FigureDefinition } from "../../../../shared/figures";

const ORDER: Array<FigureDefinition["id"]> = ["concessions", "valueAtRisk", "totalReviewed"];

export function FiguresBand() {
  const figures = demoFigures();

  return (
    <section className="bg-band-page border-t border-rule-page">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-band-page-muted">
          From one company&rsquo;s contracts
        </p>
        <div className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {ORDER.map((id) => {
            const figure = figures[id];
            const meta = FIGURES[id];
            return (
              <div key={id}>
                <div
                  className="text-band-page-ink tabular-nums"
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "clamp(2rem, 4vw, 2.75rem)",
                    lineHeight: 1.1,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {money(figure.value)}
                </div>
                <p className="mt-3 text-sm font-semibold text-band-page-ink">{meta.label}</p>
                <p className="mt-1.5 text-sm text-band-page-muted leading-relaxed">
                  {meta.definition}
                </p>
                <p className="mt-2 text-xs text-band-page-muted tabular-nums">
                  {figure.contracts} contract{figure.contracts === 1 ? "" : "s"}
                  {" · "}
                  {figure.clauses} clause{figure.clauses === 1 ? "" : "s"}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
