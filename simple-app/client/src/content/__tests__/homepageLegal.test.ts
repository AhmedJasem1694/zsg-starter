/**
 * The legal homepage's claims, and the figures that must not come back.
 *
 * The audit removed fourteen sentences. Most of them read well, which is why
 * they were written, and the one that appeared three times in three different
 * sections will be written a fourth time by somebody who has not read the
 * register. This file is the thing that stops it reaching production.
 *
 * It reads the page source rather than rendering the component. Rendering
 * would need the whole framer-motion and Lenis stack for an assertion about
 * strings, and would miss a figure sitting in a code path the test did not
 * exercise. A grep over the file catches it wherever it is.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ALLOWED_CLAIMS, claimAppliesTo } from "../claims";
import { LEGAL_HOMEPAGE_AUDIT, LEGAL_HOMEPAGE_CLAIMS, referencedClaims } from "../homepageLegal";

const SOURCE = fs.readFileSync(
  path.resolve(import.meta.dirname, "../../pages/LegalLanding.tsx"),
  "utf8",
);

/**
 * The page with its comments stripped.
 *
 * Necessary because the file's own header names the figures the audit removed,
 * which is the right place to record them and exactly what a naive grep flags.
 * The first version of this file duly failed on its own documentation. What is
 * being asserted is that no reader sees these phrases, and a reader does not
 * read comments, so comments are not part of the subject.
 *
 * Crude but sufficient: the file contains no string literal holding a comment
 * delimiter, so there is nothing for this to mangle.
 */
const PAGE = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("the register link", () => {
  it("resolves every claim the page leans on", () => {
    // Throws at module load in the page itself; asserted here so the failure
    // names the id rather than arriving as a blank screen.
    expect(() => referencedClaims()).not.toThrow();
    expect(referencedClaims()).toHaveLength(LEGAL_HOMEPAGE_CLAIMS.length);
  });

  it("uses no claim scoped away from this brand", () => {
    for (const claim of referencedClaims()) {
      expect(claimAppliesTo(claim, "legal")).toBe(true);
    }
  });

  it("does not lean on the board pack, which this brand's package excludes", () => {
    /**
     * The specific swap the brand field was added for. portfolio-total-value
     * names the board pack, an executive route the legal package does not
     * include, and this page's Portfolio risk card used to end with a sentence
     * about the board.
     */
    expect(LEGAL_HOMEPAGE_CLAIMS).not.toContain("portfolio-total-value");
    const claim = ALLOWED_CLAIMS.find((c) => c.id === "portfolio-total-value");
    expect(claim?.brand).toBe("business");
    expect(PAGE).not.toContain("needs for the board");
  });
});

describe("the figures the audit removed", () => {
  /**
   * Each of these was on the page and is forbidden. Listed as literals rather
   * than derived from LEGAL_HOMEPAGE_AUDIT: deriving them would mean a careless
   * edit to the audit record could silently disable the check it documents.
   */
  const FORBIDDEN: Array<[string, string]> = [
    ["Under five minutes", "a stated average review time; nothing records review duration"],
    ["2 to 4 hours", "manual review time, which nothing in the product measures"],
    ["£800 to £1,600", "outside counsel rates, which have no claim in the register at all"],
    ["twenty minutes", "the time-to-value figure NOT_YET_CLAIMS.implementation-time names"],
    ["20 minutes", "the same figure in digits"],
    ["never used for model training", "forbidden outright by NOT_YET_CLAIMS.provider-retention"],
    ["You can export everything", "forbidden by NOT_YET_CLAIMS.data-export; no export route exists"],
    ["gets smarter", "the system does not adjust to your behaviour on its own"],
    ["sharpens the next review", "the same claim, reworded"],
    ['"learns."', "the same claim, in one word, in the hero"],
    // ── Added by the second pass, 31 December 2026 ──────────────────────────
    [
      "24 hours",
      "a time-to-value promise nothing holds; the submission notifies nobody, " +
        "because RESEND_API_KEY is unset and the sending domain is unverified",
    ],
    [
      "reason given, at the moment it was given",
      "NOT_YET_CLAIMS.mandatory-review-reasons: a reason is required on an approval " +
        "and optional on a clause outcome, so it is not captured on every decision",
    ],
    [
      "reasoning behind every decision",
      "the same entry, in the hero and in the what-accumulates body",
    ],
    [
      "You never have to log in",
      "contradicted by ALLOWED_CLAIMS.approval-decision's limit: the escalation email " +
        "carries a link and the decision is recorded in the app",
    ],
    [
      "any contract type you configure it for",
      "a configurability claim with no register entry; CLAUSE_LABELS is a fixed enum",
    ],
    ["Ahmed", "the site says \"the person building Zane\" rather than naming anyone"],
  ];

  it.each(FORBIDDEN)("does not say %s", (phrase) => {
    expect(PAGE).not.toContain(phrase);
  });
});

describe("the audit record", () => {
  it("has a register reason for every change", () => {
    expect(LEGAL_HOMEPAGE_AUDIT.length).toBeGreaterThanOrEqual(21);
    for (const change of LEGAL_HOMEPAGE_AUDIT) {
      expect(change.where).toBeTruthy();
      expect(change.before).toBeTruthy();
      expect(change.after).toBeTruthy();
      expect(change.why).toBeTruthy();
      // The before and after must actually differ, or it is not a change.
      expect(change.before).not.toBe(change.after);
    }
  });

  it("names a real register entry in most of its reasons", () => {
    /**
     * Not all of them: one change was a hardcoded support address, which is
     * not a claim. The rest should cite the entry that failed them, so that
     * the reason survives as something checkable rather than as an opinion.
     */
    const citing = LEGAL_HOMEPAGE_AUDIT.filter((c) =>
      /ALLOWED_CLAIMS\.|NOT_YET_CLAIMS\./.test(c.why),
    );
    expect(citing.length).toBeGreaterThanOrEqual(LEGAL_HOMEPAGE_AUDIT.length - 2);
  });
});

describe("the page itself", () => {
  it("names no brand-specific mailbox", () => {
    // The support address comes from the resolved brand now.
    expect(PAGE).not.toContain("ahmed@zanelegal.ai");
  });

  it("carries no founder-persona reference", () => {
    expect(PAGE).not.toContain("Founder");
  });
});
