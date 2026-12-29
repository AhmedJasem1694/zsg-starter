/**
 * What each hostname actually receives.
 *
 * The brand tests cover the mapping; this covers the delivery, which is a
 * separate thing to get wrong. A correct resolver behind a template that still
 * ships a hardcoded title would pass every test in shared/__tests__/brand.test
 * and serve the wrong share card to both brands.
 *
 * These assertions read the real client/index.html rather than a fixture, on
 * purpose. A fixture would keep passing after someone adds a new hardcoded
 * "Zane" to the head, which is exactly the regression worth catching.
 */

import fs from "fs";
import path from "path";
import type { Request } from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearBrandHtmlCache, renderBrandedHtml } from "../brandHtml";

const saved = { ...process.env };
const BUSINESS = "zsg-starter-business-production.up.railway.app";

const TEMPLATE = fs.readFileSync(
  path.resolve(import.meta.dirname, "../../../client/index.html"),
  "utf8",
);

/** The two fields renderBrandedHtml reads, and nothing else. */
const reqFor = (host: string): Request =>
  ({ get: (h: string) => (h.toLowerCase() === "host" ? host : undefined), protocol: "https" }) as
    unknown as Request;

const render = (host: string) => renderBrandedHtml(TEMPLATE, reqFor(host));

beforeEach(() => {
  process.env.BUSINESS_HOST = BUSINESS;
  delete process.env.SITE_URL;
  // The cache is keyed by brand and origin and outlives a changed
  // BUSINESS_HOST, so a test that set a different one would otherwise be
  // served the previous test's HTML.
  clearBrandHtmlCache();
});

afterEach(() => {
  process.env = { ...saved };
  clearBrandHtmlCache();
});

describe("the legal hostnames", () => {
  it.each([
    "www.zanelegal.ai",
    "zanelegal.ai",
    "app.zanelegal.ai",
    "zsg-starter-production.up.railway.app",
  ])("%s gets the legal title and the www canonical", (host) => {
    const html = render(host);
    expect(html).toContain(
      "<title>Zane: know what your company has signed, who approved it, and why</title>",
    );
    expect(html).toContain('<link rel="canonical" href="https://www.zanelegal.ai/" />');
    expect(html).toContain('content="https://www.zanelegal.ai/og-image.png"');
    expect(html).toContain('content="Zane"'); // og:site_name
  });
});

describe("the business hostname", () => {
  it("gets its own title, canonical and share card", () => {
    const html = render(BUSINESS);
    expect(html).toContain(
      "<title>Vidimus: know what your company has signed, who approved it, and why</title>",
    );
    expect(html).toContain(`<link rel="canonical" href="https://${BUSINESS}/" />`);
    expect(html).toContain(`content="https://${BUSINESS}/og-image-business.png"`);
    expect(html).toContain('content="Vidimus"');
    // The theme class has to be in the served markup, not applied by script,
    // or the first paint is the wrong brand.
    expect(html).toContain('<html lang="en-GB" class="theme-vidimus">');
    expect(html).toContain('content="#6E5338"');
  });

  it("does not carry the other brand's title or share card", () => {
    /**
     * This used to assert on "who approved it, and why", which was unique to
     * the legal brand's title. It is not any more: Vidimus's proposition is
     * that same sentence, by instruction, so the two titles now differ only
     * in the name in front of them. The brand name is the only discriminator
     * left, which is worth knowing rather than papering over.
     */
    const html = render(BUSINESS);
    expect(html).not.toContain("<title>Zane:");
    expect(html).not.toContain("/og-image.png");
    expect(html).not.toContain("www.zanelegal.ai/");
  });
});

describe("an unknown hostname", () => {
  it("shows the legal brand but canonicalises to itself", () => {
    /**
     * The distinction the resolver exists for, asserted on the output. A
     * preview deployment claiming `canonical = www.zanelegal.ai` would have it
     * compete with production for the same pages.
     */
    const html = render("preview-abc123.up.railway.app");
    expect(html).toContain("<title>Zane: know what");
    expect(html).toContain(
      '<link rel="canonical" href="https://preview-abc123.up.railway.app/" />',
    );
  });
});

describe("the brand handed to the client", () => {
  it("is injected as JSON, so the first paint knows the brand", () => {
    const html = render(BUSINESS);
    const match = html.match(/window\.__BRAND__=(\{.*?\});<\/script>/);
    expect(match).not.toBeNull();
    const brand = JSON.parse(match![1]!);
    expect(brand.id).toBe("business");
    expect(brand.name).toBe("Vidimus");
    expect(brand.wordmark).toBe("vidimus");
    expect(brand.theme).toBe("vidimus");
    expect(brand.canonicalDomain).toBe(BUSINESS);
  });

  it("withholds the sending address and the cookie domain", () => {
    // These would otherwise be readable in the page source by anyone.
    const html = render("www.zanelegal.ai");
    expect(html).not.toContain("approvals@zanelegal.ai");
    expect(html).not.toContain("cookieDomain");
  });

  it("is injected before the module bundle, not after it", () => {
    // Otherwise the bundle's first render reads undefined and falls back.
    const html = render("www.zanelegal.ai");
    expect(html.indexOf("window.__BRAND__")).toBeLessThan(html.indexOf("/src/main.tsx"));
  });
});

describe("the template itself", () => {
  it("has no brand token left unsubstituted in the output", () => {
    /**
     * Catches a token added to index.html without a matching replacement here,
     * which renders as literal "__BRAND_WHATEVER__" in a title or a share
     * card. Checked on the output of both brands rather than on the template.
     *
     * Scoped to the head because `window.__BRAND__` in the body is the one
     * legitimate double-underscore name in the document, and the first version
     * of this assertion duly flagged it.
     */
    for (const host of ["www.zanelegal.ai", BUSINESS]) {
      const head = render(host).split("</head>")[0]!;
      expect(head).not.toMatch(/__[A-Z_]+__/);
    }
  });

  it("names no brand outside a substituted token", () => {
    /**
     * The regression this file is really for: a hardcoded brand name added to
     * the head. The business brand's HTML is the test, because every
     * hardcoded "Zane: " or "og-image.png" survives into it unchanged.
     *
     * "Zane Business" contains "Zane", so the check is for the legal brand's
     * distinctive strings rather than the bare word.
     */
    const html = render(BUSINESS);
    expect(html).not.toContain("Zane:");
    expect(html).not.toContain("the CFO and the legal team");
  });
});

describe("SITE_URL", () => {
  it("still overrides the canonical origin for both brands", () => {
    // Kept as an escape hatch for a deployment that genuinely needs one.
    process.env.SITE_URL = "https://staging.example.com";
    clearBrandHtmlCache();
    const html = render(BUSINESS);
    expect(html).toContain('<link rel="canonical" href="https://staging.example.com/" />');
    // The brand is unaffected: SITE_URL is about addressing, not identity.
    expect(html).toContain("<title>Vidimus:");
  });
});
