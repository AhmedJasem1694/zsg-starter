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
import { BRANDS } from "../../../shared/brand";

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
    expect(html).toContain(`content="https://${BUSINESS}/brand/og-vidimus-1200x630.png"`);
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

/**
 * The icons, which leaked the longest because nothing reads a PNG.
 *
 * Three of the four icon links in `client/index.html` were hardcoded to the
 * legal brand's files and the fourth was substituted from a field both brands
 * set to the same path. So the business brand served Zane's symbol in the tab,
 * on the iOS home screen, and as the icon and the name of the installed app,
 * and its share card read ZANE BUSINESS on navy under alt text describing a
 * Vidimus wordmark on sand.
 *
 * Every copy guard in the project passed throughout, because none of this is
 * copy. These assert on the rendered markup for that reason: the question is
 * what a visitor's browser is told to fetch, not what a constant says.
 */
describe("the icon set is per brand", () => {
  /** Everything the legal brand owns, as a path that must never be served to the other. */
  const LEGAL_ONLY = [
    "/favicon.svg",
    "/favicon-32.png",
    "/apple-touch-icon.png",
    "/site.webmanifest",
    "/icon-192.png",
    "/icon-512.png",
    "/og-image.png",
  ];

  const hrefs = (html: string) =>
    Array.from(html.matchAll(/(?:href|content)="([^"]+)"/g)).map((m) => m[1]!);

  it("serves the business brand none of the legal brand's icons", () => {
    const urls = hrefs(render(BUSINESS));
    for (const legal of LEGAL_ONLY) {
      // Match the path exactly, after any origin: "/favicon-32.png" must not
      // match "/brand/favicon-32.png", which is the business brand's own.
      const leaked = urls.filter((u) => u.replace(/^https?:\/\/[^/]+/, "") === legal);
      expect(leaked, `business is served ${legal}`).toEqual([]);
    }
  });

  it("leaves the legal brand on its own icons", () => {
    const urls = hrefs(render("www.zanelegal.ai")).map((u) => u.replace(/^https?:\/\/[^/]+/, ""));
    for (const own of ["/favicon.svg", "/favicon-32.png", "/apple-touch-icon.png", "/site.webmanifest"]) {
      expect(urls, `legal lost ${own}`).toContain(own);
    }
  });

  it("substitutes every icon token", () => {
    // A token nobody replaces ships as the literal `__BRAND_ICON_32__`, which
    // the browser requests and the server answers with index.html.
    for (const host of ["www.zanelegal.ai", BUSINESS]) {
      expect(render(host), `${host} has an unsubstituted token`).not.toMatch(/__BRAND_[A-Z0-9_]+__/);
    }
  });

  it("points both brands at files that exist", () => {
    // The whole set is static files under client/public, so a typo in a path
    // is a 404 on a favicon, which no test of the markup alone would notice.
    const pub = path.resolve(import.meta.dirname, "../../../client/public");
    for (const brand of Object.values(BRANDS)) {
      for (const [field, value] of Object.entries({
        favicon: brand.favicon,
        icon32: brand.icon32,
        appleTouchIcon: brand.appleTouchIcon,
        manifest: brand.manifest,
        ogImage: brand.ogImage,
      })) {
        expect(fs.existsSync(path.join(pub, value)), `${brand.id}.${field} -> ${value} is missing`).toBe(true);
      }
    }
  });

  it("describes the share card it actually serves", () => {
    /**
     * The alt text is the only description of the image anyone gets, and it
     * was the part that made the old leak worse than a wrong picture: it said
     * "The vidimus wordmark on a sand ground" while the file read ZANE
     * BUSINESS on navy, so a screen reader was told the opposite of what a
     * sighted reader saw.
     *
     * The card is a committed PNG and its words are set in the generator
     * rather than read from the brand at build time, deliberately, so that a
     * copy change cannot silently alter an image nobody has looked at. That
     * is only safe if something compares them, which is this.
     */
    const business = BRANDS.business;
    expect(business.ogImageAlt).toContain(business.name);
    expect(business.ogImageAlt, "the alt text no longer quotes the line on the card")
      .toContain(business.tagline);
    const generator = fs.readFileSync(
      path.resolve(import.meta.dirname, "../../../scripts/make-vidimus-assets.ts"),
      "utf8",
    );
    const drawn = /const TAGLINE = "([^"]+)"/.exec(generator)?.[1];
    expect(drawn, "the generator draws a different line from the one the brand declares")
      .toBe(business.tagline);
    // And the other brand's name is not in either brand's description of its
    // own card, which is the failure this whole block exists for.
    for (const brand of Object.values(BRANDS)) {
      for (const other of Object.values(BRANDS)) {
        if (other.id === brand.id) continue;
        expect(brand.ogImageAlt, `${brand.id}'s card is described as ${other.name}`)
          .not.toContain(other.name);
      }
    }
  });

  it("gives each brand a manifest that names that brand", () => {
    /**
     * A manifest is the one icon surface carrying words, and they are the
     * words a phone shows under the installed app. The legal brand's was
     * served to both, so installing Vidimus gave you an app called Zane.
     *
     * Checked against the brand table rather than against a literal, because
     * these are two static files duplicating what `shared/brand.ts` already
     * knows, and a duplicate that nothing compares is a duplicate that drifts.
     */
    const pub = path.resolve(import.meta.dirname, "../../../client/public");
    for (const brand of Object.values(BRANDS)) {
      const m = JSON.parse(fs.readFileSync(path.join(pub, brand.manifest), "utf8"));
      expect(m.name, `${brand.manifest} names the wrong brand`).toBe(brand.name);
      expect(m.short_name).toBe(brand.name);
      expect(m.theme_color).toBe(brand.themeColor);
      expect(m.icons.length, `${brand.manifest} declares no icons`).toBeGreaterThan(0);
      for (const icon of m.icons) {
        expect(fs.existsSync(path.join(pub, icon.src)), `${icon.src} is missing`).toBe(true);
        // An icon from the other brand's directory is the original bug in the
        // one place a copy guard could never reach.
        for (const other of Object.values(BRANDS)) {
          if (other.id === brand.id) continue;
          expect(icon.src).not.toBe(other.appleTouchIcon);
        }
      }
    }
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
