/**
 * Which brand a hostname is served as.
 *
 * The thing worth holding down is not that the mapping is correct today, which
 * is obvious from reading the config, but that the two questions it answers
 * stay separate: which brand to *show* (unknown hosts get the legal brand) and
 * which address to be *indexed under* (unknown hosts are canonical unto
 * themselves). Collapsing those is the mistake this deployment is one careless
 * edit away from, and it would point every preview deployment's canonical tag
 * at production.
 *
 * BUSINESS_HOST is set and cleared per test rather than read once, because the
 * variable is set on the deployment after the code ships: anything that
 * captures it at module load passes in a test suite and fails in production.
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BRANDS,
  FALLBACK_BRAND,
  brandOrigins,
  businessHost,
  hostsFor,
  matchBrandId,
  publicBrand,
  resolveBrand,
  resolveBrandId,
} from "../brand";

const saved = { ...process.env };

const BUSINESS = "zsg-starter-business-production.up.railway.app";

beforeEach(() => {
  process.env.BUSINESS_HOST = BUSINESS;
});

afterEach(() => {
  process.env = { ...saved };
});

describe("each hostname resolves to its own brand", () => {
  // The brief's first test, one row per host this deployment answers on.
  const cases: Array<[string, "legal" | "business"]> = [
    ["zanelegal.ai", "legal"],
    ["www.zanelegal.ai", "legal"],
    ["app.zanelegal.ai", "legal"],
    ["zsg-starter-production.up.railway.app", "legal"],
    [BUSINESS, "business"],
  ];

  it.each(cases)("%s serves the %s brand", (host, expected) => {
    expect(resolveBrandId(host)).toBe(expected);
    expect(matchBrandId(host)).toBe(expected);
  });

  it("gives each brand its own name, title, from-address and canonical", () => {
    const legal = resolveBrand("www.zanelegal.ai");
    expect(legal.name).toBe("Zane");
    expect(legal.title).toMatch(/^Zane: /);
    expect(legal.fromAddress).toBe("Zane <approvals@zanelegal.ai>");
    expect(legal.canonicalDomain).toBe("www.zanelegal.ai");

    const business = resolveBrand(BUSINESS);
    expect(business.name).toBe("Vidimus");
    expect(business.title).toMatch(/^Vidimus: /);
    // The display name follows the brand; the address does not move until a
    // sending domain exists for it.
    expect(business.fromAddress).toBe("Vidimus <approvals@zanelegal.ai>");
    // No domain of its own yet, so it is canonical unto itself.
    expect(business.canonicalDomain).toBe(BUSINESS);
  });

  it("gives the two brands different titles and share cards", () => {
    // Weak on its own, but it is the assertion that fails if someone copies
    // the legal brand to make a third and forgets to change the copy.
    const legal = resolveBrand("www.zanelegal.ai");
    const business = resolveBrand(BUSINESS);
    expect(business.title).not.toBe(legal.title);
    expect(business.description).not.toBe(legal.description);
    expect(business.ogImage).not.toBe(legal.ogImage);
    expect(business.ogImageAlt).not.toBe(legal.ogImageAlt);
  });
});

describe("an unknown host", () => {
  it("is served the legal brand", () => {
    expect(resolveBrandId("preview-abc123.up.railway.app")).toBe("legal");
    expect(resolveBrandId("localhost:3000")).toBe("legal");
    expect(resolveBrandId(undefined)).toBe("legal");
    expect(resolveBrandId("")).toBe("legal");
    expect(FALLBACK_BRAND).toBe("legal");
  });

  it("is reported as a miss, so it can still canonicalise to itself", () => {
    // The distinction the whole module turns on. resolveBrandId answers "what
    // do I show"; matchBrandId answers "is this host mine". A preview
    // deployment shows the legal brand and must NOT claim to be www.
    expect(matchBrandId("preview-abc123.up.railway.app")).toBeNull();
    expect(matchBrandId("localhost:3000")).toBeNull();
    expect(matchBrandId(undefined)).toBeNull();
  });
});

describe("host parsing", () => {
  it("ignores case, whitespace and the port", () => {
    expect(resolveBrandId("  WWW.ZaneLegal.AI  ")).toBe("legal");
    expect(resolveBrandId("www.zanelegal.ai:8080")).toBe("legal");
    expect(resolveBrandId(BUSINESS.toUpperCase())).toBe("business");
  });

  it("tolerates a whole URL pasted into BUSINESS_HOST", () => {
    // The likely mistake when setting the variable by hand.
    process.env.BUSINESS_HOST = `https://${BUSINESS}/`;
    expect(businessHost()).toBe(BUSINESS);
    expect(resolveBrandId(BUSINESS)).toBe("business");
  });

  it("treats an empty or whitespace BUSINESS_HOST as unset", () => {
    process.env.BUSINESS_HOST = "   ";
    expect(businessHost()).toBeNull();
  });
});

describe("when BUSINESS_HOST is unset", () => {
  beforeEach(() => {
    delete process.env.BUSINESS_HOST;
  });

  it("serves the legal brand everywhere, rather than failing", () => {
    expect(resolveBrandId(BUSINESS)).toBe("legal");
    expect(matchBrandId(BUSINESS)).toBeNull();
  });

  it("still returns a well-formed canonical domain for the business brand", () => {
    // Guards against "https://null" reaching a canonical tag.
    const business = resolveBrand("something-unmapped.example");
    expect(business.canonicalDomain).toBeTruthy();
    expect(business.canonicalDomain).not.toContain("null");
  });

  it("leaves the CORS allowlist to the legal hosts only", () => {
    expect(brandOrigins()).not.toContain(`https://${BUSINESS}`);
    expect(brandOrigins()).toContain("https://www.zanelegal.ai");
  });
});

describe("misconfiguration", () => {
  it("keeps serving the legal brand if BUSINESS_HOST names a legal host", () => {
    // Deliberate precedence. The failure then shows up on the new host, which
    // nobody is using yet, instead of taking the live site's brand away.
    process.env.BUSINESS_HOST = "www.zanelegal.ai";
    expect(resolveBrandId("www.zanelegal.ai")).toBe("legal");
  });
});

describe("the allowlist", () => {
  it("names every host of both brands, one origin at a time", () => {
    const origins = brandOrigins();
    expect(origins).toContain("https://zanelegal.ai");
    expect(origins).toContain("https://www.zanelegal.ai");
    expect(origins).toContain("https://app.zanelegal.ai");
    expect(origins).toContain("https://zsg-starter-production.up.railway.app");
    expect(origins).toContain(`https://${BUSINESS}`);
  });

  it("contains no wildcard", () => {
    // A wildcard over *.up.railway.app would let every project on the
    // platform call this API with credentials.
    for (const origin of brandOrigins()) {
      expect(origin).not.toContain("*");
      expect(origin).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    }
  });

  it("does not list a host twice when BUSINESS_HOST duplicates config", () => {
    process.env.BUSINESS_HOST = BUSINESS;
    BRANDS.business.hosts = [BUSINESS];
    try {
      expect(hostsFor("business")).toEqual([BUSINESS]);
    } finally {
      BRANDS.business.hosts = [];
    }
  });
});

describe("what the client is given", () => {
  it("withholds the sending address, the reply-to and the cookie domain", () => {
    // These reach the browser bundle otherwise: a working mailbox for a
    // scraper to find, and a cookie scope the client has no use for.
    const pub = publicBrand(BRANDS.legal) as Record<string, unknown>;
    expect(pub["fromAddress"]).toBeUndefined();
    expect(pub["replyTo"]).toBeUndefined();
    expect(pub["cookieDomain"]).toBeUndefined();
    expect(pub["hosts"]).toBeUndefined();
  });

  it("keeps what a page has to render", () => {
    const pub = publicBrand(BRANDS.business);
    expect(pub.name).toBe("Vidimus");
    expect(pub.wordmark).toBe("vidimus");
    expect(pub.supportEmail).toBeTruthy();
    expect(pub.defaultPackage).toBe("business");
  });
});

describe("cookies", () => {
  it("scopes the legal brand to its own subdomains", () => {
    expect(BRANDS.legal.cookieDomain).toBe(".zanelegal.ai");
  });

  it("leaves a brand without a domain host-scoped", () => {
    /**
     * The blocker this whole field exists for. A cookie scoped to
     * ".zanelegal.ai" is never sent to a *.up.railway.app host, and
     * "up.railway.app" is on the public suffix list so no Domain attribute
     * can cover it. Setting one here would make login appear to succeed and
     * every request after it arrive unauthenticated.
     */
    expect(BRANDS.business.cookieDomain).toBeNull();
  });
});

describe("themes", () => {
  it("gives each brand a theme and a chrome colour", () => {
    /**
     * Both are read by the server when it renders the HTML, so a brand
     * missing either paints the wrong first screen rather than failing.
     */
    expect(BRANDS.legal.theme).toBe("zane");
    expect(BRANDS.business.theme).toBe("vidimus");
    for (const b of Object.values(BRANDS)) {
      expect(b.themeColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("does not share a theme between brands", () => {
    // Two brands on one theme file is a rename, not a brand.
    const themes = Object.values(BRANDS).map((b) => b.theme);
    expect(new Set(themes).size).toBe(themes.length);
  });
});
