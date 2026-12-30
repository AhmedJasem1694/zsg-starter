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
import fs from "fs";
import path from "path";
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

describe("the email palette", () => {
  /**
   * Mail and exports cannot read the theme: an email client ignores custom
   * properties and an export opens with none of the application's CSS. So the
   * colours are literal, and the only safe place for a literal brand colour is
   * here beside the brand it belongs to. Six renderers carried 137 of them,
   * drifted into three different reds and a teal that exists nowhere else.
   *
   * These are the pairs that actually appear in the markup. Checked here
   * rather than by eye, because the drift was invisible until it was collected
   * into one table: #D97706 on #FFFBEB had been 3.07:1 since the first email.
   */
  const luminance = (hex: string) => {
    const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };

  const PAIRS: Array<[keyof typeof BRANDS.legal.email, keyof typeof BRANDS.legal.email, number]> = [
    ["onInk", "ink", 4.5],
    ["onInkMuted", "ink", 4.5],
    ["text", "surface", 4.5],
    ["muted", "surface", 4.5],
    ["faint", "surface", 4.5],
    // The escalation email puts its labels on a paper-coloured box inside the
    // card, so faint has two grounds and has to clear both.
    ["faint", "paper", 4.5],
    ["text", "paper", 4.5],
    ["muted", "paper", 4.5],
    ["onAccent", "accent", 4.5],
    ["red", "redSurface", 4.5],
    ["amber", "amberSurface", 4.5],
    ["green", "greenSurface", 4.5],
  ];

  it("reads at AA on every pair the markup puts together", () => {
    const failures: string[] = [];
    for (const [id, b] of Object.entries(BRANDS)) {
      for (const [fg, bg, min] of PAIRS) {
        const r = ratio(b.email[fg], b.email[bg]);
        if (r < min) failures.push(`${id}: ${fg} on ${bg} is ${r.toFixed(2)}:1`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("declares every role on every brand, as a valid hex", () => {
    // A missing role is an empty style value, which an email client renders as
    // inherited or as nothing at all, with no error anywhere.
    const roles = Object.keys(BRANDS.legal.email);
    for (const [id, b] of Object.entries(BRANDS)) {
      expect(Object.keys(b.email).sort(), `${id} declares different roles`).toEqual(roles.sort());
      for (const [role, value] of Object.entries(b.email)) {
        expect(value, `${id}.${role}`).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });
});

describe("per-brand imagery", () => {
  /**
   * A screenshot is the brand. The business homepage was showing the legal
   * application, navy and ZANE legible inside it, beside the Vidimus headline,
   * and alt text in a shared content file described "the Zane portfolio view"
   * to every reader of both brands.
   *
   * So the file and the sentence describing it live on the brand together, and
   * this checks that neither names the other one. Filenames as well as alt
   * text: a path is read aloud by nothing, but it is read by whoever next
   * wires an image up, and /images/hero-portfolio.webp on the business brand
   * is exactly the mistake that started this.
   */
  const OTHER: Record<string, RegExp> = {
    legal: /\bvidimus\b/i,
    business: /\bzane\b/i,
  };

  it("names no other brand in a capture's path or its alt text", () => {
    const offenders: string[] = [];
    for (const [id, b] of Object.entries(BRANDS)) {
      const other = OTHER[id]!;
      const images = [
        ["heroImage", b.heroImage, b.heroImageAlt],
        ["heroImage1440", b.heroImage1440, b.heroImageAlt],
        ["ogImage", b.ogImage, b.ogImageAlt],
        ["appScreens.finance", b.appScreens.finance.src, b.appScreens.finance.alt],
        ["appScreens.lawyers", b.appScreens.lawyers.src, b.appScreens.lawyers.alt],
      ] as const;
      for (const [name, src, alt] of images) {
        if (other.test(src)) offenders.push(`${id}.${name} path: ${src}`);
        if (other.test(alt)) offenders.push(`${id}.${name} alt: ${alt.slice(0, 70)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("gives every capture alt text that describes it", () => {
    for (const [id, b] of Object.entries(BRANDS)) {
      for (const [name, img] of Object.entries(b.appScreens)) {
        expect(img.src, `${id}.${name}`).toMatch(/^\/[\w/-]+\.(webp|png)$/);
        // Long enough to be a description rather than a label.
        expect(img.alt.length, `${id}.${name} alt is too short to describe a screen`).toBeGreaterThan(60);
      }
    }
  });
});

describe("captures against the claims register", () => {
  /**
   * A screenshot on the public site is public copy, and the register governs
   * public copy. So a capture has to clear it before it can be wired to a
   * brand, and the result of clearing it is written down here rather than
   * remembered.
   *
   * Checked on 30 December 2026 by extracting the text actually inside each
   * captured viewport and reading it against ALLOWED_CLAIMS and
   * NOT_YET_CLAIMS. Nothing matched a forbidden claim. One capture failed on a
   * limit, which a keyword scan would not have caught.
   */
  const CLEARED: Record<string, string> = {
    "monthly-report.webp":
      "monthly-report, portfolio-exposure, timings, escalation-routing, " +
      "negotiation-intelligence. Every figure prints the rule that produced it, " +
      "and it claims no total under management, which portfolio-total-value's limit forbids.",
    "approvals.webp":
      "approval-decision and escalation-routing. The reason shown is a recorded " +
      "one from the seed, and the approver is named against the decision.",
    "dashboard.webp":
      "intake, portfolio-exposure, timings. The pilot notice is a caution, not a claim.",
    "library.webp": "intake and legacy-import.",
  };

  /**
   * Not cleared, and the reason is the point.
   *
   * negotiation-intelligence carries the limit "Patterns are computed from
   * stored decision_events, not generated. Do not describe them as predictions
   * or advice." The screen labels a block "Suggested action" and another
   * "Action recommended". In the product that is a fixed prompt attached to a
   * computed pattern, which is defensible; in a screenshot on a marketing page
   * it reads as the product giving advice, which is the thing the limit exists
   * to prevent. Publishing it needs the screen reworded first, and rewording
   * it changes the legal brand's application too, so it is a decision rather
   * than a tidy-up.
   */
  const NOT_CLEARED: Record<string, string> = {
    "counterparties.webp":
      "negotiation-intelligence limit: 'Do not describe them as predictions or advice'. " +
      "The screen shows 'Suggested action' and 'Action recommended'.",
  };

  it("wires only captures that have cleared the register", () => {
    const wired = Object.values(BRANDS).flatMap((b) =>
      Object.values(b.appScreens).map((s) => s.src),
    );
    const offenders = wired
      .filter((src) => src.startsWith("/screens/"))
      .map((src) => src.split("/").pop()!)
      .filter((file) => !(file in CLEARED));
    expect(offenders, `not cleared: ${offenders.map((f) => NOT_CLEARED[f] ?? "unreviewed").join("; ")}`).toEqual([]);
  });

  it("keeps the review list in step with the captures on disk", () => {
    // A capture nobody has read against the register is not cleared by
    // default, and a note for a file that no longer exists is a note nobody
    // will notice is stale.
    const dir = path.resolve(import.meta.dirname, "../../client/public/screens/vidimus");
    const onDisk = fs.readdirSync(dir).filter((f) => f.endsWith(".webp")).sort();
    const reviewed = [...Object.keys(CLEARED), ...Object.keys(NOT_CLEARED)].sort();
    expect(onDisk, "every capture must be reviewed, cleared or not").toEqual(reviewed);
  });
});
