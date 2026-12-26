/**
 * What each package grants, and what the navigation does with it.
 *
 * Two layers, deliberately. featuresFor() is the policy and is pure; the nav
 * filter is what a customer actually sees. Testing only the first would pass
 * while every destination stayed visible, and testing only the second would
 * pass while the policy said something different to the route guards.
 *
 * The nav arrays are imported from AppLayout rather than copied, so a
 * destination added later without a `requires` tag shows up here as an item
 * the business package can reach when it should not.
 */

import { describe, expect, it } from "vitest";
import { featuresFor, packageOf, brandForPackage } from "../../../../shared/brand";
import { FOUNDER_ITEMS, LEGAL_GROUPS, forPackage } from "../../components/layout/AppLayout";

/** Every destination a package leaves in the grouped legal nav. */
const legalDestinations = (pkg: Parameters<typeof featuresFor>[0]): string[] =>
  forPackage(featuresFor(pkg))
    .groups(LEGAL_GROUPS)
    .flatMap((g) => g.items.map((i) => i.to));

const founderDestinations = (pkg: Parameters<typeof featuresFor>[0]): string[] =>
  forPackage(featuresFor(pkg)).items(FOUNDER_ITEMS).map((i) => i.to);

describe("a legal-package account", () => {
  const features = featuresFor("legal");

  it("sees no executive surface", () => {
    /**
     * The brief called this "no executive routes". There are none by that
     * name: this app has never had an /executive or /board-pack route. The
     * executive surface is the Portfolio Risk page and the board pack and
     * monthly report exports that live on it, so that is what is gated, and
     * blocking the page blocks the two exports with it.
     */
    expect(features.executive).toBe(false);
    expect(legalDestinations("legal")).not.toContain("/app/legal/portfolio");
    expect(founderDestinations("legal")).not.toContain("/app/legal/portfolio");
  });

  it("keeps bulk review and playbook editing", () => {
    expect(features.bulkReview).toBe(true);
    expect(features.playbookEditing).toBe(true);
    expect(legalDestinations("legal")).toContain("/app/legal/bulk-review");
    expect(legalDestinations("legal")).toContain("/app/legal/playbook");
  });
});

describe("a business-package account", () => {
  const features = featuresFor("business");

  it("sees no bulk review and no playbook editing", () => {
    expect(features.bulkReview).toBe(false);
    expect(features.playbookEditing).toBe(false);
    const destinations = legalDestinations("business");
    expect(destinations).not.toContain("/app/legal/bulk-review");
    expect(destinations).not.toContain("/app/legal/playbook");
    expect(founderDestinations("business")).not.toContain("/app/legal/bulk-review");
    expect(founderDestinations("business")).not.toContain("/app/legal/playbook");
  });

  it("keeps the executive surface", () => {
    expect(features.executive).toBe(true);
    expect(legalDestinations("business")).toContain("/app/legal/portfolio");
  });
});

describe("the both package", () => {
  it("grants everything, and is what an existing account reads as", () => {
    /**
     * The migration decision. Every company predates this field and reads back
     * as an empty string; if that resolved to the serving brand's default,
     * adding the flag would have taken the playbook away from every existing
     * customer the first time someone opened the business host.
     */
    expect(packageOf(undefined)).toBe("both");
    expect(packageOf("")).toBe("both");
    expect(packageOf("   ")).toBe("both");
    expect(featuresFor("both")).toEqual({
      executive: true,
      bulkReview: true,
      playbookEditing: true,
    });
  });

  it("leaves every destination in the nav", () => {
    const all = LEGAL_GROUPS.flatMap((g) => g.items.map((i) => i.to));
    expect(legalDestinations("both")).toEqual(all);
    expect(founderDestinations("both")).toEqual(FOUNDER_ITEMS.map((i) => i.to));
  });
});

describe("reading the stored value", () => {
  it("ignores case and surrounding whitespace", () => {
    expect(packageOf(" Legal ")).toBe("legal");
    expect(packageOf("BUSINESS")).toBe("business");
  });

  it("falls back to everything on an unrecognised value", () => {
    /**
     * A typo in one row should show up as a customer seeing too much, which
     * somebody notices and fixes, rather than as a customer locked out of
     * their own contracts.
     */
    expect(packageOf("buisness")).toBe("both");
    expect(packageOf("null")).toBe("both");
  });
});

describe("the nav model itself", () => {
  it("drops a group that empties out rather than leaving a bare heading", () => {
    // Contrived: no package empties a whole group today. Asserted so that one
    // which does later does not render a heading that expands to nothing.
    const groups = forPackage({
      executive: false,
      bulkReview: false,
      playbookEditing: false,
    }).groups([
      { label: "Only gated", icon: LEGAL_GROUPS[0]!.icon, items: [
        { to: "/a", icon: LEGAL_GROUPS[0]!.icon, label: "A", requires: "executive" },
      ] },
    ]);
    expect(groups).toEqual([]);
  });

  it("tags exactly the three gated destinations and no others", () => {
    /**
     * Pins the gate to the three features. A fourth tag appearing here means
     * either a new package feature that this file has not been told about, or
     * a destination tagged by accident, and both are worth a failing test.
     */
    const tagged = [...LEGAL_GROUPS.flatMap((g) => g.items), ...FOUNDER_ITEMS]
      .filter((i) => i.requires)
      .map((i) => `${i.to} -> ${i.requires}`);
    expect([...new Set(tagged)].sort()).toEqual([
      "/app/legal/bulk-review -> bulkReview",
      "/app/legal/playbook -> playbookEditing",
      "/app/legal/portfolio -> executive",
    ]);
  });
});

describe("which brand writes to a company", () => {
  it("follows the package, since mail has no Host to resolve", () => {
    expect(brandForPackage("business")).toBe("business");
    expect(brandForPackage("legal")).toBe("legal");
    // Something has to be chosen for an account that holds both.
    expect(brandForPackage("both")).toBe("legal");
  });
});
