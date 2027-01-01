/**
 * How components reach the theme.
 *
 * themes.test.ts holds the contract between the two stylesheets. This holds the
 * contract between the stylesheets and the markup: that no component spells a
 * colour itself, that every utility it reaches for can actually paint, and that
 * each brand's type is the brand's own.
 *
 * Three faults these were written for, each of which had already shipped:
 *
 *   a colour literal in a page, which is correct for the brand it was picked
 *   for and wrong for the other one, and invisible until a second brand exists;
 *
 *   an opacity modifier on a role Tailwind cannot inject an alpha into, which
 *   drops the utility entirely and paints nothing, with no error anywhere;
 *
 *   a typeface declared in a theme and read by nothing, which is how the whole
 *   Vidimus interface stayed in Satoshi.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import config from "../../../../tailwind.config";

const here = (p: string) => path.resolve(import.meta.dirname, p);
const SRC = here("../../");
const read = (p: string) => fs.readFileSync(p, "utf8");

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "__tests__") walk(full, out); }
    else if (e.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

const rel = (f: string) => path.relative(SRC, f);

/* ── The colour palette, flattened the way Tailwind flattens it ───────────── */

type Colors = Record<string, unknown>;
const COLORS = (config as unknown as { theme: { extend: { colors: Colors } } }).theme.extend.colors;

/** { "severity-red": "rgb(var(--sev-red-fg-rgb) / <alpha-value>)", ... } */
function flatten(obj: Colors, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  for (const [key, value] of Object.entries(obj)) {
    const name = key === "DEFAULT" ? prefix : prefix ? `${prefix}-${key}` : key;
    if (value && typeof value === "object") flatten(value as Colors, name, out);
    else if (typeof value === "string") out[name] = value;
  }
  return out;
}
const PALETTE = flatten(COLORS);

describe("no component spells a colour", () => {
  /**
   * The files each brand draws for itself, and why each is allowed.
   *
   * ZaneLogo and VidimusWordmark are one component per brand behind a
   * dispatcher: a brown inside VidimusWordmark is the business brand's own mark,
   * not a leak, and ZaneLogo is where the legal brand's symbol is defined. The
   * dispatcher itself holds no colour and so needs no excuse. LegalLanding is
   * the legal brand's own homepage and is never served to the business brand.
   */
  const PER_BRAND = [
    "components/ZaneLogo.tsx",
    "components/wordmark/VidimusWordmark.tsx",
    "pages/LegalLanding.tsx",
  ];

  const appFiles = () =>
    [...walk(path.join(SRC, "pages")), ...walk(path.join(SRC, "components"))]
      .filter((f) => !PER_BRAND.some((a) => rel(f).endsWith(a)));

  it("leaves no colour literal in a page or a component", () => {
    const offenders: string[] = [];
    for (const file of appFiles()) {
      for (const m of read(file).matchAll(/#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?\b/g)) {
        offenders.push(`${rel(file)}  ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  /**
   * Tailwind's own palette is the other spelling of the same problem.
   *
   * text-slate-400 is not a literal and is exactly as brand-blind as #94A3B8:
   * the scale was chosen against navy and reads as dirt on brown. 217 uses
   * remain, and they are not converted here because most of them would need a
   * role whose Zane value is a Tailwind grey one step from a role that already
   * exists, and the rest carry opacity modifiers on severity colours that have
   * no channel form yet. Picking the wrong near neighbour is the one thing this
   * pass is not allowed to do, so they wait.
   *
   * Recorded per file, as a ceiling. A new file reaching for the palette fails,
   * and so does an existing one reaching for more of it. Going down is free.
   */
  const PALETTE_CEILING: Record<string, number> = {
    "pages/LegalLanding.tsx": 47,
    "components/ProductProof.tsx": 27,
    "pages/ContractLibrary.tsx": 21,
    "pages/Onboarding.tsx": 17,
    "pages/Regulations.tsx": 17,
    "pages/Dashboard.tsx": 14,
    "pages/DocumentFirstDashboard.tsx": 8,
    "pages/NotFound.tsx": 6,
    "pages/VendorIntelligence.tsx": 6,
    "components/legal/LegalLayout.tsx": 5,
    "pages/ApprovalDecision.tsx": 5,
    "pages/Playbook.tsx": 5,
    "pages/Resources.tsx": 5,
    "pages/Settings.tsx": 5,
    "components/ResourcePageLayout.tsx": 4,
    "pages/ReviewDetail.tsx": 4,
    "pages/TeamManagement.tsx": 4,
    "components/landing/CtaSection.tsx": 3,
    "components/UpgradeBanner.tsx": 3,
    "components/IntegrationStatusBadge.tsx": 2,
    "pages/BulkReview.tsx": 2,
    "pages/LegacyReview.tsx": 2,
    "pages/LitigationIntake.tsx": 2,
    "pages/Approvals.tsx": 1,
    "pages/OutcomeConfirmation.tsx": 1,
    "pages/Portfolio.tsx": 1,
  };

  const SCALE =
    /\b(?:[a-z-]+:)*(?:text|bg|border|border-[trblxy]|ring|divide|from|to|via|fill|stroke|placeholder|decoration|outline)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}/g;

  it("reaches for Tailwind's own palette no more often than recorded", () => {
    const over: string[] = [];
    for (const file of [...walk(path.join(SRC, "pages")), ...walk(path.join(SRC, "components"))]) {
      const n = [...read(file).matchAll(SCALE)].length;
      if (n === 0) continue;
      const ceiling = PALETTE_CEILING[rel(file)] ?? 0;
      if (n > ceiling) over.push(`${rel(file)}: ${n} uses, recorded ceiling ${ceiling}`);
    }
    expect(over).toEqual([]);
  });

  it("still draws every per-brand file it excuses", () => {
    // An exclusion for a file with no colours in it is cover for the next one.
    for (const a of PER_BRAND) {
      const full = path.join(SRC, a);
      expect(fs.existsSync(full), `${a} is excused but does not exist`).toBe(true);
      expect(/#[0-9A-Fa-f]{6}/.test(read(full)), `${a} has no literal left; drop its exclusion`).toBe(true);
    }
  });
});

describe("every colour utility can actually paint", () => {
  /**
   * Tailwind rewrites a colour at build time. Given `text-label-ink/80` it has
   * to produce `rgb(R G B / 0.8)`, and it cannot look inside `var(--label-ink)`
   * to find R, G and B, so it gives up and emits no rule at all. The class is in
   * the markup, the element paints with whatever it inherits, and nothing
   * anywhere reports a problem.
   *
   * A role the components reach for with a modifier therefore needs its
   * channels: `rgb(var(--x-rgb) / <alpha-value>)`.
   */
  const MODIFIER = /(?:^|[\s"'`{])(?:[a-z-]+:)*(?:text|bg|border|border-[trblxy]|ring|divide|divide-[xy]|outline|fill|stroke|shadow|from|to|via|placeholder|caret|accent|decoration)-([a-z][a-z0-9-]*)\/\d+/g;

  /**
   * Modifiers that are dead today and were dead before this work.
   *
   * Each one is a role with no channel form, so the utility is dropped and the
   * element falls back to its inherited colour. They are listed rather than
   * fixed because giving them a colour CHANGES the legal brand: the element
   * currently paints the inherited value, and painting the intended one is a
   * visible difference. That belongs in a commit that says so, with the screens
   * looked at, not in a colour substitution pass.
   */
  const KNOWN_DEAD = new Map([
    ["rule-deep", "border-rule-deep/60 and /40 on the marketing bands"],
    ["label-ink", "text-label-ink/80 in the nav rail"],
    ["info-ink", "text-info-ink/70 on the dashboard"],
    ["band-page", "bg-band-page/5 on the marketing page"],
    ["accent-ink-hover", "bg-accent-ink-hover/50 on a link's pressed state"],
    ["cta-deep", "shadow-cta-deep/25 on the deep band's button"],
  ]);

  /** Every name in the palette that cannot take an alpha. */
  const noAlpha = new Set(
    Object.entries(PALETTE)
      .filter(([, v]) => v.includes("var(--") && !v.includes("<alpha-value>"))
      .map(([k]) => k),
  );

  function offenders(): Map<string, string[]> {
    const found = new Map<string, string[]>();
    for (const file of walk(SRC)) {
      for (const m of read(file).matchAll(MODIFIER)) {
        const name = m[1]!;
        if (!noAlpha.has(name)) continue;
        if (!found.has(name)) found.set(name, []);
        found.get(name)!.push(`${rel(file)}  ${m[0].trim()}`);
      }
    }
    return found;
  }

  it("applies no opacity modifier to a role that has no channel form", () => {
    const unexpected = [...offenders()].filter(([name]) => !KNOWN_DEAD.has(name));
    expect(unexpected.flatMap(([, where]) => where)).toEqual([]);
  });

  it("still has every dead modifier it records", () => {
    // One that has been fixed should lose its entry, or the list stops being a
    // worklist and starts being a blanket.
    const found = offenders();
    for (const [name, why] of KNOWN_DEAD) {
      expect(found.has(name), `${name} is recorded dead (${why}) but no longer appears; drop its entry`).toBe(true);
    }
  });

  it("gives the severity palette channels, because the application uses them", () => {
    // text-severity-amber/80 and bg-severity-red-surface/40 are live markup, so
    // this is the one family where a plain var() would break a visible state.
    for (const band of ["red", "amber", "green", "neutral"]) {
      expect(PALETTE[`severity-${band}`], `severity-${band}`).toContain("<alpha-value>");
      expect(PALETTE[`severity-${band}-surface`], `severity-${band}-surface`).toContain("<alpha-value>");
    }
  });
});

describe("the palette reads the theme", () => {
  /**
   * tailwind.config.ts is read by both brands, so a hex in it is a colour one
   * brand chose and the other inherits. There were thirty; the nineteen with no
   * call sites are gone and the rest read roles.
   */
  it("holds one colour literal, and says why in place", () => {
    const literals = Object.entries(PALETTE).filter(([, v]) => /^#[0-9A-Fa-f]{6}$/.test(v));
    // line-dark is the exception. `border-line-dark/60` is live on the legal
    // homepage and works only because the value is a hex: pointing it at
    // --rule-deep would drop the utility and delete a border from a page this
    // work must not change. --rule-deep needs a channel form first, and Vidimus
    // cannot have one while its value is an rgba().
    expect(literals.map(([k]) => k)).toEqual(["line-dark"]);
  });

  it("names no Zane-only colour as a utility", () => {
    // navy-* keeps its name because fourteen call sites use it, and the name is
    // Zane's while the value is now the brand's. These are the ones that were
    // a hex AND a brand name at the same time.
    const gone = ["navy-bg", "navy-card", "navy-elevated", "navy-surface", "navy-hover",
      "risk-red", "risk-red-bg", "risk-red-text", "risk-amber", "risk-amber-bg", "risk-amber-text",
      "risk-green", "risk-green-bg", "risk-green-text", "risk-grey", "risk-grey-bg", "risk-grey-text",
      "border-subtle", "border-default", "border-strong",
      "slate-text", "slate-secondary", "slate-tertiary", "slate-accent"];
    expect(gone.filter((k) => k in PALETTE)).toEqual([]);
  });
});

describe("each brand's type is its own", () => {
  const theme = (name: string) => read(here(`../${name}.css`));

  /** The first family a variable names, unquoted. */
  function face(css: string, variable: string): string | undefined {
    const m = css.match(new RegExp(`^\\s*${variable}:\\s*'([^']+)'`, "m"));
    return m?.[1];
  }

  it("sets Fraunces as Vidimus's title face and Inter as its interface face", () => {
    const v = theme("vidimus");
    // Two pairs, because two things read the type: `body` is font-ui and
    // `.t-display` resolves --font-serif. A brand that names one and not the
    // other is set half in the other brand's face.
    expect(face(v, "--font-display")).toBe("Fraunces");
    expect(face(v, "--font-serif")).toBe("Fraunces");
    expect(face(v, "--font-ui")).toBe("Inter");
    expect(face(v, "--font-sans")).toBe("Inter");
  });

  it("leaves Zane in Satoshi and Source Serif 4", () => {
    const z = theme("zane");
    expect(face(z, "--font-ui")).toBe("Satoshi");
    expect(face(z, "--font-sans")).toBe("Satoshi");
    expect(face(z, "--font-serif")).toBe("Source Serif 4");
    expect(face(z, "--font-display")).toBe("Syncopate");
  });

  it("makes the title and interface faces reachable from the markup", () => {
    // Both variables existed in both themes and nothing read either of them, so
    // Vidimus declared Fraunces and Inter into a vacuum.
    const families = (config as unknown as { theme: { extend: { fontFamily: Record<string, string[]> } } })
      .theme.extend.fontFamily;
    expect(families.ui).toEqual(["var(--font-ui)"]);
    expect(families.display).toEqual(["var(--font-display)"]);
  });

  it("sets the body in the interface face rather than in a family name", () => {
    expect(read(here("../../index.css"))).toContain("body { @apply font-ui");
  });

  it("lets the brand answer whether a headline figure is tabular", () => {
    /**
     * Vidimus lines its figures up; Zane does not, and that is not an oversight.
     * Turning tabular figures on changes the advance width of every digit, which
     * is a visible change to the legal brand, so it waits for its own commit.
     * The metric role is unaffected: .t-metric has always been tabular on both.
     */
    const numeric = (name: string) => theme(name).match(/^\s*--figure-numeric:\s*([^;]+);/m)?.[1];
    expect(numeric("zane")).toBe("normal");
    expect(numeric("vidimus")).toBe("tabular-nums");
    const css = read(here("../../index.css"));
    expect(css).toMatch(/\.t-display \{[^}]*font-variant-numeric: var\(--figure-numeric\)/);
    expect(css).toMatch(/\.t-display-medium \{[^}]*font-variant-numeric: var\(--figure-numeric\)/);
    expect(css).toMatch(/\.t-metric \{[^}]*font-variant-numeric: tabular-nums/);
  });
});
