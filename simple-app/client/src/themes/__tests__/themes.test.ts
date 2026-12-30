/**
 * The theme contract.
 *
 * Two brands declare the same variable names and the server picks one per
 * request. Three things can break that silently, and each has broken once
 * already during this work, so each has a test here:
 *
 *   a variable declared in one theme and not the other, which leaves a
 *   component painting with an empty value on one brand only;
 *
 *   a colour literal escaping into a component, which then survives the brand
 *   it was chosen for;
 *
 *   a font fetched from a third party at runtime, which is both a privacy
 *   leak and a render-blocking request to somebody else's server.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { BRANDS } from "../../../../shared/brand";

const here = (p: string) => path.resolve(import.meta.dirname, p);
const read = (p: string) => fs.readFileSync(here(p), "utf8");

const THEMES = ["zane", "vidimus"] as const;

/** Custom-property names declared in a theme's base scope. */
function declared(theme: string): Set<string> {
  const css = read(`../${theme}.css`);
  const start = css.indexOf(`html.theme-${theme} {`);
  const end = css.indexOf("\n}", start);
  return new Set(
    [...css.slice(start, end).matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]!),
  );
}

describe("the two themes declare the same contract", () => {
  it("has no variable in one theme and not the other", () => {
    const [a, b] = THEMES.map(declared);
    const onlyZane = [...a!].filter((n) => !b!.has(n));
    const onlyVidimus = [...b!].filter((n) => !a!.has(n));
    expect({ onlyZane, onlyVidimus }).toEqual({ onlyZane: [], onlyVidimus: [] });
  });

  it("declares a usable number of variables", () => {
    // Guards the guard: two empty files would pass the comparison above.
    for (const t of THEMES) expect(declared(t).size).toBeGreaterThan(30);
  });

  it("declares every colour as a valid hex, rgba or HSL triple", () => {
    /**
     * A Cyrillic A once reached a hex literal here. CSS drops an invalid
     * value silently, so the variable resolves to nothing and whatever reads
     * it paints with the inherited colour.
     */
    for (const t of THEMES) {
      const css = read(`../${t}.css`);
      const values = [...css.matchAll(/^\s*--[\w-]+:\s*([^;]+);/gm)].map((m) => m[1]!.trim());
      const colours = values.filter((v) => v.startsWith("#") || v.startsWith("rgba"));
      for (const v of colours) {
        expect(v, `${t}.css: ${v}`).toMatch(/^(#[0-9A-Fa-f]{6}|rgba?\([\d\s,.]+\))$/);
      }
    }
  });

  it("uses html.theme-* so it outranks :root", () => {
    /**
     * A bare class and :root have equal specificity, and @import must come
     * first in a file, so :root always came later and always won. Only the
     * colliding names were lost, which is why it looked like it worked.
     */
    for (const t of THEMES) {
      expect(read(`../${t}.css`)).toContain(`html.theme-${t} {`);
      expect(read(`../${t}.css`)).not.toMatch(new RegExp(`^\\.theme-${t} \\{`, "m"));
    }
  });

  it("declares each variable once per scope", () => {
    /**
     * The same thing has now gone wrong three times in three languages: a
     * duplicate `colors` key in tailwind.config.ts discarded the severity
     * palette, a duplicate `--radius` in this theme's contract block changed
     * every card corner on the legal brand, and a duplicate `.t-display` in
     * index.css left a rule that never applied. In each case the later one
     * wins silently and the earlier one reads as if it were in force.
     */
    const duplicates: string[] = [];
    for (const theme of THEMES) {
      const css = read(`../${theme}.css`);
      for (const m of css.matchAll(/^(html[^{]*)\{([^}]*)\}/gm)) {
        const seen = new Set<string>();
        for (const d of m[2]!.matchAll(/^\s*(--[\w-]+):/gm)) {
          const name = d[1]!;
          if (seen.has(name)) duplicates.push(`${m[1]!.trim()} declares ${name} twice`);
          seen.add(name);
        }
      }
    }
    expect(duplicates).toEqual([]);
  });

  it("scopes .theme-light inside each brand", () => {
    // AppLayout puts .theme-light on <main>. Without a per-brand scope the
    // application renders in the other brand's colours inside its own frame.
    for (const t of THEMES) {
      expect(read(`../${t}.css`)).toContain(`html.theme-${t} .theme-light {`);
    }
  });
});

describe("contrast", () => {
  /**
   * The severity palette was the one part of the theme that was not actually
   * themed. Tailwind's `severity.*` colours read `--sev-*`, which only
   * `styles/tokens.css` declared, while both theme files declared a parallel
   * `--severity-*` set that nothing but four unused `.rag-pill-*` rules read.
   * So every badge on both brands painted from the same palette, and the
   * Vidimus contrast corrections reached nothing. One vocabulary now, declared
   * per theme, and these are the measurements that keep it honest.
   */

  const hex = (v: string) => {
    const m = v.trim().match(/^#([0-9A-Fa-f]{6})$/);
    return m ? m[1]! : null;
  };

  /** WCAG relative luminance. */
  function luminance(h: string): number {
    const chan = [0, 2, 4].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * chan[0]! + 0.7152 * chan[1]! + 0.0722 * chan[2]!;
  }

  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };

  /** Every `selector { ... }` block in a file, with its declarations. */
  function scopes(theme: string): Array<{ selector: string; vars: Record<string, string> }> {
    const css = read(`../${theme}.css`);
    return [...css.matchAll(/^(html[^{]*)\{([^}]*)\}/gm)].map((m) => ({
      selector: m[1]!.trim(),
      vars: Object.fromEntries(
        [...m[2]!.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((d) => [d[1]!, d[2]!.trim()]),
      ),
    }));
  }

  /**
   * One pair is knowingly under AA.
   *
   * Zane's neutral is `#64748B` on `#F1F5F9`, which is 4.34:1. Those are the
   * values `styles/tokens.css` has always shipped, and this round of work was
   * a rebrand whose single hardest constraint was that the legal brand render
   * identically before and after. Darkening it is a visible change to the
   * legal brand, so it belongs in its own commit rather than riding along in
   * a theme refactor.
   *
   * Listed rather than skipped: an allowance that has to be written down and
   * matched exactly cannot quietly grow to cover the next failure too.
   */
  const KNOWN_BELOW_AA = new Map([["html.theme-zane neutral", 4.34]]);

  it("pairs every severity foreground with its surface at 4.5:1", () => {
    /**
     * Amber was the one that failed: #C98A1B on paper is 2.76:1, which is
     * invisible to a reader who needs contrast and fine to one who does not,
     * so it survives review by eye indefinitely.
     */
    const failures: string[] = [];
    for (const theme of THEMES) {
      for (const { selector, vars } of scopes(theme)) {
        for (const band of ["red", "amber", "green", "neutral"]) {
          const fg = hex(vars[`--sev-${band}-fg`] ?? "");
          const surface = hex(vars[`--sev-${band}-surface`] ?? "");
          if (!fg || !surface) continue;
          const r = ratio(fg, surface);
          if (r >= 4.5) continue;
          const allowed = KNOWN_BELOW_AA.get(`${selector} ${band}`);
          // Allowed only at the ratio recorded, so a further regression on the
          // same pair still fails.
          if (allowed !== undefined && Math.abs(r - allowed) < 0.01) continue;
          failures.push(`${selector} ${band}: #${fg} on #${surface} is ${r.toFixed(2)}:1`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("still has every allowance it claims to need", () => {
    // An allowance for a pair that now passes is stale, and a stale allowance
    // is how the next real failure gets waved through.
    const measured = new Map<string, number>();
    for (const theme of THEMES) {
      for (const { selector, vars } of scopes(theme)) {
        for (const band of ["red", "amber", "green", "neutral"]) {
          const fg = hex(vars[`--sev-${band}-fg`] ?? "");
          const surface = hex(vars[`--sev-${band}-surface`] ?? "");
          if (fg && surface) measured.set(`${selector} ${band}`, ratio(fg, surface));
        }
      }
    }
    for (const [key, claimed] of KNOWN_BELOW_AA) {
      const actual = measured.get(key);
      expect(actual, `${key} is allowed below AA but no longer declared`).toBeDefined();
      expect(actual!, `${key} now measures ${actual!.toFixed(2)}:1; drop the allowance`).toBeLessThan(4.5);
      expect(Math.abs(actual! - claimed), `${key} measures ${actual!.toFixed(2)}:1, allowance says ${claimed}`).toBeLessThan(0.01);
    }
  });

  it("declares all four severity bands wherever it declares any", () => {
    // A scope that sets red, amber and green but not neutral leaves neutral
    // falling through to the other brand's default, which is what happened.
    const failures: string[] = [];
    for (const theme of THEMES) {
      for (const { selector, vars } of scopes(theme)) {
        const present = ["red", "amber", "green", "neutral"].filter((b) => vars[`--sev-${b}-fg`]);
        if (present.length > 0 && present.length < 4) {
          failures.push(`${selector} declares ${present.join(", ")} only`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("reads body text against its own ground at 4.5:1", () => {
    const failures: string[] = [];
    for (const theme of THEMES) {
      for (const { selector, vars } of scopes(theme)) {
        const paper = hex(vars["--paper"] ?? "");
        if (!paper) continue;
        for (const name of ["--text", "--muted"]) {
          const fg = hex(vars[name] ?? "");
          if (!fg) continue;
          const r = ratio(fg, paper);
          if (r < 4.5) failures.push(`${selector} ${name}: #${fg} on #${paper} is ${r.toFixed(2)}:1`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

describe("brand config", () => {
  it("gives every brand the fields the server renders from", () => {
    for (const brand of Object.values(BRANDS)) {
      expect(brand.name).toBeTruthy();
      expect(brand.wordmark).toBeTruthy();
      expect(brand.tagline).toBeTruthy();
      expect(brand.proposition).toBeTruthy();
      expect(brand.description).toBeTruthy();
      expect(brand.theme).toMatch(/^(zane|vidimus)$/);
      expect(brand.themeColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("names a theme file that exists", () => {
    for (const brand of Object.values(BRANDS)) {
      expect(fs.existsSync(here(`../${brand.theme}.css`))).toBe(true);
    }
  });

  it("reaches the wordmark through the dispatcher, not ZaneLogo", () => {
    /**
     * Ten files imported ZaneLogo directly, so the security page, the sign-in
     * page, onboarding, the 404 and the legal pages all rendered Zane's cobalt
     * symbol in Syncopate while serving the business brand. The word itself was
     * right, because ZaneLogo reads brand.wordmark, which is what made it hard
     * to see: "vidimus" set in Zane's lockup still reads as a logo.
     *
     * Two files may import it. The dispatcher, which is the point. And
     * LegalLanding, which is the legal brand's own homepage and is never
     * served to the business brand.
     */
    const ALLOWED = [
      "components/wordmark/index.tsx", // the dispatcher
      "pages/LegalLanding.tsx", // the legal brand's own homepage
      "components/ZaneLogo.tsx", // where it is defined
    ];
    const root = here("../../");
    const offenders: string[] = [];

    // Imports and JSX usage only. Matching the bare name caught the several
    // files whose comments explain that the dispatcher resolves to ZaneLogo,
    // which is documentation rather than a dependency.
    const USES = /<ZaneLogo[\s/>]|import\s*\{[^}]*\bZaneLogo\b[^}]*\}/;

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.name.endsWith(".tsx")) {
          const rel = path.relative(root, full);
          if (ALLOWED.some((a) => rel.endsWith(a))) continue;
          if (USES.test(fs.readFileSync(full, "utf8"))) offenders.push(rel);
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });

  it("carries the Vidimus identity", () => {
    const v = BRANDS.business;
    expect(v.name).toBe("Vidimus");
    expect(v.wordmark).toBe("vidimus");
    expect(v.tagline).toBe("Seen. Approved. On record.");
    expect(v.theme).toBe("vidimus");
  });
});

describe("no third-party fonts", () => {
  const HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com", "use.typekit.net", "cdn.jsdelivr"];

  it("names no font host in the HTML template or the stylesheets", () => {
    const sources = [
      read("../../../index.html"),
      read("../../index.css"),
      ...THEMES.map((t) => read(`../${t}.css`)),
    ];
    for (const src of sources) {
      for (const host of HOSTS) expect(src).not.toContain(host);
    }
  });

  it("self-hosts every declared face under /fonts", () => {
    const css = read("../../index.css");
    const srcs = [...css.matchAll(/src:\s*url\('([^']+)'\)/g)].map((m) => m[1]!);
    expect(srcs.length).toBeGreaterThan(0);
    for (const src of srcs) expect(src).toMatch(/^\/fonts\//);
  });

  it("ships the faces each brand's theme asks for", () => {
    /**
     * A theme naming a family nothing serves falls back to Georgia, which
     * looks like a bug nobody can find. Checked against the files on disk.
     */
    const dir = here("../../../public/fonts");
    const files = fs.readdirSync(dir).join(" ");
    expect(files).toMatch(/Fraunces/);
    expect(files).toMatch(/Inter-Variable/);
    expect(files).toMatch(/Satoshi/);
    expect(files).toMatch(/SourceSerif4/);
  });
});

describe("the accent family", () => {
  /**
   * Each accent step exists twice: as a hex, which SVG and plain CSS can
   * paint, and as an "r g b" triple, which is the only form Tailwind can
   * inject an alpha into. Two spellings of one colour drift, so this checks
   * they do not.
   *
   * The triples were added because bg-accent-soft/15 rendered nothing at all:
   * Tailwind's opacity modifier rewrites a colour at build time and cannot do
   * it to a var() holding a hex, so 31 tints across the application silently
   * stopped painting. The only reason it surfaced was a colour census of one
   * page against the previous build.
   */
  const STEPS = ["accent-ink", "accent-soft", "accent-light", "accent-deep", "accent-deepest"];

  function vars(theme: string): Record<string, string> {
    const css = read(`../${theme}.css`);
    const start = css.indexOf(`html.theme-${theme} {`);
    const end = css.indexOf("\n}", start);
    return Object.fromEntries(
      [...css.slice(start, end).matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1]!, m[2]!.trim()]),
    );
  }

  it("spells every step the same colour as a hex and as channels", () => {
    const mismatches: string[] = [];
    for (const theme of THEMES) {
      const v = vars(theme);
      for (const step of STEPS) {
        const hex = v[`--${step}`];
        const rgb = v[`--${step}-rgb`];
        expect(hex, `${theme} --${step}`).toBeTruthy();
        expect(rgb, `${theme} --${step}-rgb`).toBeTruthy();
        const fromHex = [1, 3, 5].map((i) => parseInt(hex!.slice(i, i + 2), 16)).join(" ");
        if (fromHex !== rgb) mismatches.push(`${theme} ${step}: ${hex} is "${fromHex}", triple says "${rgb}"`);
      }
    }
    expect(mismatches).toEqual([]);
  });
});

describe("interactive states", () => {
  /**
   * A hover that repaints the colour it already had.
   *
   * These are invisible in every way that matters: they type-check, they
   * render, they look right in a screenshot, and the only symptom is that
   * nothing happens under the pointer. Sixteen had accumulated.
   *
   * The pattern needs the trailing boundary. Without it,
   * "bg-cta-deep hover:bg-cta-deep-hover" matches as a dead hover, because
   * Tailwind's own naming puts a word boundary at the hyphen. Counting them
   * that way reported twenty-eight, including four on the legal homepage that
   * were working perfectly.
   */
  const DEAD = /\b(text|bg|border)-([a-z0-9-]+) hover:\1-\2(?![\w-])/g;

  /**
   * Empty, and kept so the next one has somewhere to go.
   *
   * The last four were not all the same fault. Two were sign-in links in the
   * marketing nav whose six siblings all deepen to the band's ink, so they
   * were simply the odd two out. The other two were the current-page link in
   * a nav where the inactive links are text-white/50 hover:text-white: that
   * one is already at the hover colour because it is the page you are on, and
   * it should not move. The class was redundant rather than wrong, so it was
   * removed instead of given a hover the design does not want.
   */
  const ALLOWED = new Map<string, string>();

  function walk(dir: string, out: string[] = []): string[] {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "__tests__") walk(full, out);
      } else if (entry.name.endsWith(".tsx")) out.push(full);
    }
    return out;
  }

  it("leaves no hover that repaints its own colour", () => {
    const src = here("../../");
    const offenders: string[] = [];
    for (const file of walk(src)) {
      const rel = path.relative(src, file);
      if (ALLOWED.has(rel)) continue;
      for (const m of fs.readFileSync(file, "utf8").matchAll(DEAD)) {
        offenders.push(`${rel}  ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("still needs every exception it lists", () => {
    // An allowance for a file that no longer has one is cover for the next.
    const src = here("../../");
    for (const [rel, why] of ALLOWED) {
      const full = path.join(src, rel);
      expect(fs.existsSync(full), `${rel} is allowed (${why}) but does not exist`).toBe(true);
      const found = [...fs.readFileSync(full, "utf8").matchAll(DEAD)];
      expect(found.length, `${rel} no longer has a dead hover; drop its allowance`).toBeGreaterThan(0);
    }
  });
});

describe("dark mode", () => {
  /**
   * Dark mode is half here, and the half that is here is unreachable.
   *
   * tailwind.config.ts sets darkMode: ["class"], next-themes is installed, and
   * themes/vidimus.css carries an html.theme-vidimus.dark block redefining 43
   * variables. From the outside that reads as implemented. It is not: no
   * ThemeProvider is mounted, nothing writes the class onto <html>, and there
   * is no prefers-color-scheme rule, so the block cannot be reached.
   *
   * That is dormant, not broken, which is why this does not simply fail. What
   * would be broken is switching it on while only one brand has a dark scope:
   * the business brand would go dark and the legal brand would stay exactly as
   * it was, having apparently done something. So this fails on the
   * combination, and otherwise lets the asymmetry stand and be seen.
   */
  const declaresDark = (theme: string) => read(`../${theme}.css`).includes(`html.theme-${theme}.dark`);

  /** Anything that could put the class on the page. */
  function wiredUp(): string[] {
    const src = here("../../");
    const signals: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== "__tests__") walk(full);
          continue;
        }
        if (!/\.(tsx?|css)$/.test(e.name)) continue;
        const body = fs.readFileSync(full, "utf8");
        const rel = path.relative(src, full);
        // Importing next-themes is not wiring: sonner.tsx calls useTheme()
        // with no provider above it, which is why this looks for a mounted
        // provider rather than the import.
        if (/<ThemeProvider\b/.test(body)) signals.push(`${rel}: mounts ThemeProvider`);
        if (/documentElement\.classList\.(add|toggle)\(\s*["'`]dark/.test(body)) signals.push(`${rel}: sets the dark class`);
        if (/@media[^{]*prefers-color-scheme\s*:\s*dark/.test(body)) signals.push(`${rel}: honours prefers-color-scheme`);
      }
    };
    walk(src);
    return signals;
  }

  it("is not switched on while only one brand has a dark scope", () => {
    const withDark = THEMES.filter(declaresDark);
    const lopsided = withDark.length > 0 && withDark.length < THEMES.length;
    const signals = wiredUp();
    if (!lopsided) return;
    expect(
      signals,
      `only ${withDark.join(", ")} defines a dark scope. Give every brand one before wiring this up, ` +
        "or the other brand stays light while appearing to switch.",
    ).toEqual([]);
  });

  it("records which brands define a dark scope", () => {
    // Fails when a brand gains or loses one, so the state above stays true.
    expect(Object.fromEntries(THEMES.map((t) => [t, declaresDark(t)]))).toEqual({
      zane: false,
      vidimus: true,
    });
  });
});

describe("the dark scope cannot reach the application body", () => {
  /**
   * Even if the class were set, the application would stay light.
   *
   * AppLayout puts .theme-light on <main>. In vidimus.css,
   * "html.theme-vidimus.dark" and "html.theme-vidimus .theme-light" have the
   * same specificity, one element and two classes each, and the light scope
   * appears later in the file, so it wins everywhere inside <main>. Forcing
   * the class in a browser confirms it: the root's variables change and the
   * page renders light.
   *
   * So the dark block reaches the nav rail and nothing else. That is worth
   * knowing before anyone wires a toggle to it and concludes dark mode is
   * broken, when what is actually wrong is the order of two rules.
   */
  it("puts .theme-light after .dark, which is why the body stays light", () => {
    for (const theme of THEMES) {
      const css = read(`../${theme}.css`);
      const dark = css.indexOf(`html.theme-${theme}.dark {`);
      const light = css.indexOf(`html.theme-${theme} .theme-light {`);
      if (dark === -1) continue;
      expect(light, `${theme} declares .dark but no .theme-light`).toBeGreaterThan(-1);
      // Recorded, not asserted as desirable: this is the current behaviour and
      // the test exists so changing it is deliberate.
      expect(light, `${theme}: .theme-light no longer follows .dark, so the body now darkens`).toBeGreaterThan(dark);
    }
  });
});
