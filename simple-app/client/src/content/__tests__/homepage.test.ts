/**
 * The business homepage's register link, and the rules its leads have to pass.
 *
 * ../homepageLegal has had a test like this since the brand field was added.
 * This file is the missing half. The asymmetry was not academic: `homepage.ts`
 * named `playbook-baseline` in two sections, an entry scoped brand "legal"
 * because it ends "and can be edited" and playbook editing is the one thing
 * the business package does not grant. `referencedClaims()` here resolved ids
 * and never checked the scope, so the business page could borrow a legal claim
 * while the legal page could not borrow a business one.
 *
 * The lead rules come from the brief for this page and are checkable, so they
 * are checked rather than written in a comment that nobody opens:
 *
 *   1. Every section lead names money, authority or a signature. This is a
 *      finance-first page, and a lead that names none of the three is a
 *      legal-software lead with a finance eyebrow above it.
 *   2. No lead uses "AI", "intelligence", "insights" or "memory". Each is a
 *      category word rather than a thing the reader gets, and three of the
 *      four have a register entry warning against the claim they imply.
 */

import { describe, expect, it } from "vitest";
import { claimAppliesTo } from "../claims";
import {
  HERO,
  HOMEPAGE_BRAND,
  SECTIONS,
  SECTION_ORDER,
  FOOTER,
  referencedClaims,
} from "../homepage";

describe("the register link", () => {
  it("resolves every claim the page leans on", () => {
    expect(() => referencedClaims()).not.toThrow();
    expect(referencedClaims().length).toBeGreaterThan(0);
  });

  it("uses no claim scoped away from this brand", () => {
    for (const claim of referencedClaims()) {
      expect(claimAppliesTo(claim, HOMEPAGE_BRAND), `${claim.id} is scoped ${claim.brand}`).toBe(
        true,
      );
    }
  });

  it("does not lean on the playbook, which this brand's package cannot edit", () => {
    /**
     * The specific swap this guard was added for. The business package has no
     * playbook editing, and playbook-baseline ends on exactly that, so a line
     * resting on it promises a screen a business-package buyer cannot reach.
     * The comparison against the company's own positions survives on
     * rag-verdict, which applies to both brands.
     */
    const ids = referencedClaims().map((c) => c.id);
    expect(ids).not.toContain("playbook-baseline");
    expect(ids).toContain("rag-verdict");
  });
});

describe("the section leads", () => {
  /**
   * The hero has no headline of its own on purpose: the h1 is the serving
   * brand's `proposition`, because this file is read by both brands and the h1
   * is the one line that has to name the product. So the hero is checked
   * against the brand table rather than against this file.
   */
  const leads = SECTION_ORDER.filter((id) => id !== "hero").map((id) => {
    const section = SECTIONS[id];
    expect(section, `${id} is in SECTION_ORDER but not in SECTIONS`).toBeTruthy();
    return [id, section.headline] as const;
  });

  const MONEY_AUTHORITY_SIGNATURE =
    /\b(pound|pounds|£|money|ledger|cost|costs|invoice|price|priced|spend|value|committed|commitment|approv\w*|sign\w*|name against|named|authority|decision someone made|signed off)\b/i;

  it.each(leads)("%s names money, authority or a signature", (_id, headline) => {
    expect(headline).toMatch(MONEY_AUTHORITY_SIGNATURE);
  });

  const BANNED = /\b(AI|intelligence|insights|memory)\b/i;

  it.each(leads)("%s uses none of the banned words", (_id, headline) => {
    expect(headline).not.toMatch(BANNED);
  });

  it("holds the hero's h1 in the brand table, not here", async () => {
    const { BRANDS } = await import("../../../../shared/brand");
    const proposition = BRANDS.business.proposition;
    expect(HERO).not.toHaveProperty("headline");
    expect(proposition).toMatch(MONEY_AUTHORITY_SIGNATURE);
    expect(proposition).not.toMatch(BANNED);
  });
});

describe("the page's own links", () => {
  it("points every footer anchor at a section that exists", () => {
    /**
     * This failed when it was written. FOR_LEGAL.id became
     * "works-with-lawyers" with its heading change and the footer kept
     * "#for-legal", so the link scrolled nowhere. A renamed section is exactly
     * the moment an in-page anchor rots, and nothing else would have said so.
     */
    const ids = new Set<string>(SECTION_ORDER);
    for (const link of FOOTER.sectionLinks) {
      expect(ids, `${link.href} (${link.label})`).toContain(link.href.replace(/^#/, ""));
    }
  });
});
