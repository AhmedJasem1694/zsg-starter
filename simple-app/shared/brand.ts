/**
 * Two brands, one deployment, selected by hostname.
 *
 * The same Node service, PocketBase, volume and database serve both. Nothing
 * about a review, an approval or an audit entry differs by brand: that data is
 * shared and is never forked. What differs is presentation and addressing, by
 * which is meant the name on the page, the address it is indexed under, the
 * address an email comes from and the link inside it.
 *
 * ── Why a resolver and not a build flag ─────────────────────────────────────
 *
 * A build-time brand would mean two builds, two services and two deploys of
 * the same code, which is the architecture this deliberately avoids. The brand
 * is therefore resolved per request from the Host header, on the server, and
 * handed to the client. The client never decides; it is told. A client that
 * guessed from `window.location` would be right until the first alias was
 * added and then silently wrong.
 *
 * ── Two questions that look like one ────────────────────────────────────────
 *
 * "Which brand is this host serving?" and "which address should this page be
 * indexed under?" are different, and conflating them breaks preview
 * deployments. An unrecognised host serves the legal brand, because something
 * has to be shown, but it must still canonicalise to *itself*: telling a
 * crawler that a preview URL is really www.zanelegal.ai would have the preview
 * compete with production for the same pages. So `matchBrandId` reports a miss
 * honestly and `resolveBrandId` is the one that applies the fallback.
 *
 * ── Adding a real domain later ──────────────────────────────────────────────
 *
 * One entry in `hosts` below plus one custom domain on the Railway service.
 * Set `canonicalDomain` at the same time, and `cookieDomain` if sessions
 * should span its subdomains. See CLAUDE.md.
 */

/** Which brand a host is serving. */
export type BrandId = "legal" | "business";

/**
 * What a company account can do. Separate from brand on purpose: brand is
 * which door someone came in through, package is what they bought. A visitor
 * on the business host can hold a legal-package account, and must still see
 * the legal navigation when they log in.
 */
export type PackageId = "legal" | "business" | "both";

/** A capture and what it actually shows. Read by a screen reader, so not a caption. */
export interface BrandImage {
  src: string;
  srcSet?: string;
  alt: string;
}

export interface Brand {
  id: BrandId;
  /** Display name, used in copy, page titles and email subjects. */
  name: string;
  /** The wordmark text. Separate from `name` so a stylised mark can differ. */
  wordmark: string;
  /** The small line under the wordmark in the lockup. */
  tagline: string;
  /**
   * The browser-chrome colour, for <meta name="theme-color">.
   *
   * The one colour that has to live here rather than in the theme file: a
   * meta tag cannot read a CSS variable. It is the brand's structural dark,
   * the same value the theme calls --ink.
   */
  themeColor: string;
  /**
   * The theme file this brand is painted with, by name.
   *
   * Resolves to client/src/themes/<theme>.css, which is injected as a class on
   * <html> by the server from the resolved brand. Every brand file declares
   * the same variable names, so a component reads `var(--accent)` and never
   * learns which brand it is in.
   */
  theme: "zane" | "vidimus";
  /**
   * The homepage's h1: what this brand says it does, in one sentence.
   *
   * Here rather than in the homepage copy because it is the line that has to
   * change when the brand does, and leaving it in the content file is how the
   * business homepage ended up titled with the legal brand's proposition.
   */
  proposition: string;
  /**
   * The host this brand should be indexed under, without scheme.
   *
   * `null` means "no domain of its own yet": the host the request arrived on
   * is used instead, so a Railway-provided hostname canonicalises to itself
   * rather than to the other brand's domain.
   */
  canonicalDomain: string | null;
  /** Where a human should write to. Shown on the site and in error paths. */
  supportEmail: string;
  /**
   * The From on outbound mail. Must be on a domain verified at the sending
   * provider; an unverified sender is refused outright rather than delivered
   * unbranded, which is why both brands currently sit on zanelegal.ai.
   */
  fromAddress: string;
  /** Reply-To, where a reply should not go to the sending address. */
  replyTo: string;
  /**
   * The legal entity behind this brand, as a blank until the company details
   * exist. The legal pages mark it rather than guessing, and it must never be
   * filled with an invented name.
   */
  legalEntity: string;
  /** What a new account signing up on this brand gets. */
  defaultPackage: PackageId;
  /** Page title and meta description, per brand. */
  title: string;
  description: string;
  /**
   * The line under "Sign in to X" on the sign-in card.
   *
   * Its own field rather than `tagline`, because the logo lockup directly
   * above it already prints the tagline, and the legal brand's is "Legal
   * Intelligence": reusing it put the same two words on the same small card
   * twice. Kept out of the content files because it is per brand, like the
   * title and the proposition beside it here.
   */
  /**
   * The marketing nav, per brand.
   *
   * It was one array in content/homepage.ts, which is the business brand's
   * copy file: the legal homepage carries its own header, so the two were
   * never shared and that array was only ever the business one. Here instead
   * because the nav names the audiences a brand is sold to, and those differ.
   */
  /**
   * The captures the marketing page shows of the product.
   *
   * Per brand because a screenshot IS the brand: the business page was showing
   * the legal application, navy and all, next to the Vidimus headline. The alt
   * text lives here with the file it describes, so the two cannot drift and so
   * a test can check neither names the other brand.
   */
  appScreens: { finance: BrandImage; lawyers: BrandImage };
  navLinks: Array<{ href: string; label: string }>;
  signInSubtitle: string;
  /**
   * Static assets, served from client/public and generated by
   * scripts/generate-brand-assets.ts. Per brand because a share card carries
   * the headline of the page it links to, and the two brands' homepages make
   * different promises.
   */
  ogImage: string;
  /** Describes what is actually in `ogImage`, including its wordmark. */
  ogImageAlt: string;
  /**
   * The icon set, which is per brand for the same reason the wordmark is.
   *
   * All four of these were one set shared by both brands until the business
   * brand was checked in a browser: three of the four links in
   * `client/index.html` were hardcoded and the fourth, `favicon`, was
   * substituted but pointed at the same file from both brands, so Vidimus
   * served Zane's symbol in the tab, on the iOS home screen, and as the name
   * and icon of the installed app. An asset leaks a brand exactly as loudly
   * as a sentence does, and nothing in the copy guards caught it because
   * there is no copy in a PNG.
   *
   * `favicon` is the SVG browsers prefer, `icon32` the raster for the ones
   * that ignore it, `appleTouchIcon` the 180 square iOS rounds itself, and
   * `manifest` the web app manifest, which cannot be shared because it names
   * the brand inside it.
   */
  favicon: string;
  icon32: string;
  appleTouchIcon: string;
  manifest: string;
  /**
   * The hero capture, which is a picture of this brand's own application.
   *
   * It has to be per brand for the same reason the wordmark does, and more
   * obviously: the image is a screenshot of the product, so serving Zane's
   * capture on the Vidimus homepage put a navy interface with ZANE legible
   * inside it directly beside Vidimus's own headline. Produced by
   * scripts/capture-hero.ts, which writes both the 2x file named here and the
   * 1440-wide companion that `heroImage1440` names.
   */
  /** Colours for mail and exports, which cannot read the theme. */
  email: EmailPalette;
  heroImage: string;
  heroImage1440: string;
  /** What the capture actually shows. Read by a screen reader, so it is not a caption. */
  heroImageAlt: string;
  /**
   * The Cookie `Domain` attribute in production, or `null` for host-scoped.
   *
   * This is not cosmetic. A cookie set for `.zanelegal.ai` is not sent to a
   * `*.up.railway.app` host at all, and `up.railway.app` is on the public
   * suffix list so no domain attribute can cover it either. A brand without a
   * domain of its own therefore has to use a host-scoped cookie, which is the
   * narrower setting and works, rather than a shared one, which does not.
   */
  cookieDomain: string | null;
  /** Hosts that mean this brand, lowercase and without a port. */
  hosts: string[];
}

export const BRANDS: Record<BrandId, Brand> = {
  legal: {
    id: "legal",
    name: "Zane",
    wordmark: "ZANE",
    tagline: "Legal Intelligence",
    appScreens: {
      finance: {
        src: "/images/monthly-report.webp",
        srcSet: "/images/monthly-report-1440.webp 1440w, /images/monthly-report.webp 2880w",
        alt: "A Zane monthly legal report for Meridian Financial Technologies, showing red-flag exposure, the contracts reviewed this month, the renewals falling due next quarter, and the counterparties deviating from standard terms.",
      },
      lawyers: {
        src: "/images/review-clause-analysis.webp",
        srcSet: "/images/review-clause-analysis-1440.webp 1440w, /images/review-clause-analysis.webp 2880w",
        alt: "A Zane contract review, showing the counterparty's known negotiating patterns, the escalation routed to Legal with its reason, and a clause flagged Red with the wording that triggered it.",
      },
    },
    navLinks: [
      { href: "#how-it-works", label: "How it works" },
      { href: "#for-finance", label: "For finance" },
      { href: "#for-legal", label: "For legal" },
      { href: "#security", label: "Security" },
    ],
    signInSubtitle: "Your legal decision engine",
    themeColor: "#080E1C",
    theme: "zane",
    // The legal homepage sets its own h1, a cycling phrase restored with the
    // page. Kept here anyway so the field is never empty for a brand.
    proposition: "Contract review that remembers.",
    canonicalDomain: "www.zanelegal.ai",
    supportEmail: "ahmed@zanelegal.ai",
    fromAddress: "Zane <approvals@zanelegal.ai>",
    replyTo: "ahmed@zanelegal.ai",
    legalEntity: "[TODO: registered company name]",
    defaultPackage: "legal",
    title: "Zane: know what your company has signed, who approved it, and why",
    description:
      "Zane records what your company has signed, who approved it and why, so that what the business committed to and what it gave away can be read off the contracts themselves.",
    /**
     * Zane's email values, taken from the renderers it replaced, with four
     * corrected.
     *
     * The renderers had drifted apart: the escalation email used a teal that
     * appears nowhere else in the product, and three different reds, ambers
     * and greens were in use across the three mails. Collapsing them onto one
     * palette exposed that the surviving values do not read: #D97706 on
     * #FFFBEB is 3.07:1 and #94A3B8 on white is 2.56:1, both well under AA for
     * text, and both had been there since the first email shipped. They are
     * darkened to the nearest value that clears 4.5:1 rather than carried
     * forward, since this pass is changing these files anyway.
     */
    email: {
      ink: "#0B1020",
      onInk: "#FFFFFF",
      paper: "#F8FAFC",
      surface: "#FFFFFF",
      text: "#334155",
      muted: "#64748B",
      faint: "#687381",
      onInkMuted: "#94A3B8",
      rule: "#E2E8F0",
      accent: "#2563EB",
      onAccent: "#FFFFFF",
      red: "#D52525",
      redSurface: "#FEF2F2",
      redRule: "#FECACA",
      amber: "#AF6005",
      amberSurface: "#FFFBEB",
      amberRule: "#FDE68A",
      green: "#12843C",
      greenSurface: "#F0FDF4",
      greenRule: "#BBF7D0",
    },
    heroImage: "/images/hero-portfolio.webp",
    heroImage1440: "/images/hero-portfolio-1440.webp",
    heroImageAlt:
      "The Portfolio Risk screen in Zane, showing red-flag exposure across a " +
      "contract portfolio, the clause types the flags fall into, and the " +
      "counterparties deviating most from standard terms.",
    ogImage: "/og-image.png",
    ogImageAlt:
      "The ZANE wordmark on a deep navy ground, above the line: Know what your company has signed, who approved it, and why.",
    favicon: "/favicon.svg",
    icon32: "/favicon-32.png",
    appleTouchIcon: "/apple-touch-icon.png",
    manifest: "/site.webmanifest",
    cookieDomain: ".zanelegal.ai",
    hosts: [
      "zanelegal.ai",
      "www.zanelegal.ai",
      "app.zanelegal.ai",
      "zsg-starter-production.up.railway.app",
    ],
  },
  business: {
    id: "business",
    name: "Vidimus",
    /**
     * Lowercase deliberately, and set in Fraunces. The wordmark is drawn, not
     * typed: see client/src/components/wordmark/. "We have seen" in Latin,
     * which is what a signed-off contract records.
     */
    wordmark: "vidimus",
    tagline: "Seen. Approved. On record.",
    /**
     * Captured from the business brand's own application by
     * scripts/shoot-brands.ts' sibling in the session tooling, at 1440 wide in
     * the light theme, after the re-skin. Neither shows the other brand's
     * name, wordmark or palette; there is a test.
     */
    appScreens: {
      finance: {
        /**
         * The monthly report, which is what the legal brand shows in the same
         * slot. Not the portfolio: the hero is already that screen, and the
         * two captures described themselves in nearly the same sentence.
         */
        src: "/screens/vidimus/monthly-report.webp",
        alt: "A Vidimus monthly contract report for Meridian Financial Technologies, showing contracts reviewed, value at risk and conceded value with the rule behind each figure, the renewals falling due next quarter, and the counterparties deviating from standard terms.",
      },
      lawyers: {
        src: "/screens/vidimus/approvals.webp",
        alt: "The Approvals screen in Vidimus, showing a contract routed to a named approver before signature, with the clause that triggered it and the reason recorded against the decision.",
      },
    },
    /**
     * Finance and operations, not legal. The legal material has not been cut,
     * it has moved: "Works with your lawyers" sits lower on the page, where it
     * answers the question a CFO asks second rather than first.
     */
    navLinks: [
      { href: "#how-it-works", label: "How it works" },
      { href: "#for-finance", label: "For finance" },
      { href: "#for-operations", label: "For operations" },
      { href: "#security", label: "Security" },
    ],
    signInSubtitle: "The record of what your company signed",
    themeColor: "#6E5338",
    proposition: "Know what your company has signed, who approved it, and why.",
    theme: "vidimus",
    // No domain of its own yet. Resolved to the request host, which is the
    // Railway hostname in BUSINESS_HOST. Set this to the real domain when one
    // is bought and it takes precedence.
    canonicalDomain: null,
    supportEmail: "ahmed@zanelegal.ai",
    /**
     * Deliberately the same sending domain as the legal brand. A business
     * sending domain has to be verified at the provider before it can be used,
     * and until it is, mail from it is rejected rather than delivered with the
     * wrong name on it. The display name carries the brand in the meantime.
     */
    fromAddress: "Vidimus <approvals@zanelegal.ai>",
    replyTo: "ahmed@zanelegal.ai",
    legalEntity: "[TODO: registered company name]",
    defaultPackage: "business",
    title: "Vidimus: know what your company has signed, who approved it, and why",
    description:
      "Vidimus records what your company has signed, who approved it and why. Every commitment, every concession, every signature, on one record.",
    /**
     * The same roles in Vidimus's palette, taken from themes/vidimus.css so an
     * email and the application it links to are the same product. The severity
     * values are the contrast-corrected ones: amber on a tint is 4.86:1 here,
     * where Zane's #D97706 on #FFFBEB would be 2.9:1 and unreadable on paper.
     */
    email: {
      ink: "#6E5338",
      onInk: "#EFE6D6",
      paper: "#EFE6D6",
      surface: "#FBF7F0",
      text: "#2A231C",
      muted: "#746554",
      faint: "#726657",
      onInkMuted: "#D9CDB9",
      rule: "#DFD4C4",
      accent: "#0F2E2A",
      onAccent: "#FBF7F0",
      red: "#B63F2D",
      redSurface: "#F7E7E3",
      redRule: "#E8CDC6",
      amber: "#8A5F13",
      amberSurface: "#F7EDDC",
      amberRule: "#E6D4B4",
      green: "#2B7449",
      greenSurface: "#E4F0E8",
      greenRule: "#C6DECF",
    },
    heroImage: "/images/hero-portfolio-business.webp",
    heroImage1440: "/images/hero-portfolio-business-1440.webp",
    heroImageAlt:
      "The Portfolio Risk screen in Vidimus, showing value at risk across a " +
      "contract portfolio, the clause types the flags fall into, and the " +
      "counterparties deviating most from standard terms.",
    /**
     * Generated from the Vidimus mark by scripts/make-vidimus-assets.ts.
     *
     * This was `/og-image-business.png`, which read ZANE BUSINESS in Zane's
     * wordmark on Zane's navy, under the alt text below describing a Vidimus
     * wordmark on sand. Every Vidimus link shared anywhere unfurled as the
     * other brand, and the alt text told a screen reader it had not.
     */
    ogImage: "/brand/og-vidimus-1200x630.png",
    ogImageAlt:
      "The Vidimus wordmark, a broad-nib V and the word in a serif, in dark green on a sand ground, above the line: Seen. Approved. On record.",
    favicon: "/brand/favicon-tile.svg",
    icon32: "/brand/favicon-32.png",
    appleTouchIcon: "/brand/favicon-180.png",
    manifest: "/site-business.webmanifest",
    // Host-scoped: see the field comment. A *.up.railway.app host cannot be
    // covered by any Domain attribute, so sessions are pinned to the one host.
    cookieDomain: null,
    hosts: [],
  },
};

/** The brand served when a host matches nothing. Stated once, used everywhere. */
export const FALLBACK_BRAND: BrandId = "legal";

const bare = (host: string) => host.trim().toLowerCase().replace(/:\d+$/, "");

/**
 * The host that means the business brand, from BUSINESS_HOST.
 *
 * Read at call time rather than captured at module load, because the variable
 * is set on the deployment after this code ships, and a captured value would
 * mean the deploy that sets it still serves one brand until the next restart.
 */
export function businessHost(): string | null {
  const raw = process.env.BUSINESS_HOST?.trim();
  if (!raw) return null;
  // Tolerate a whole URL being pasted in, which is the likely mistake.
  const stripped = raw.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  return bare(stripped) || null;
}

/** Every host that means `id`, including any contributed by the environment. */
export function hostsFor(id: BrandId): string[] {
  const configured = BRANDS[id].hosts;
  if (id !== "business") return [...configured];
  const biz = businessHost();
  return biz && !configured.includes(biz) ? [...configured, biz] : [...configured];
}

/**
 * Which brand a host is serving, or `null` if it is not a host this
 * deployment knows about.
 *
 * Statically configured hosts win over BUSINESS_HOST. If the variable is ever
 * set to a legal hostname by accident, serving the established brand is the
 * safer failure: the live site keeps working and the misconfiguration shows up
 * on the new host instead of taking down the old one.
 */
export function matchBrandId(host: string | undefined | null): BrandId | null {
  if (!host) return null;
  const h = bare(host);
  if (BRANDS.legal.hosts.includes(h)) return "legal";
  if (BRANDS.business.hosts.includes(h)) return "business";
  const biz = businessHost();
  if (biz && h === biz) return "business";
  return null;
}

/** Which brand a host serves, falling back to legal for anything unknown. */
export function resolveBrandId(host: string | undefined | null): BrandId {
  return matchBrandId(host) ?? FALLBACK_BRAND;
}

/**
 * The brand for a host, with `canonicalDomain` filled in from the request host
 * where the brand has no domain of its own.
 */
export function resolveBrand(host: string | undefined | null): Brand {
  const brand = BRANDS[resolveBrandId(host)];
  if (brand.canonicalDomain) return brand;
  const fallbackHost = host ? bare(host) : businessHost();
  return {
    ...brand,
    // Last resort is the other brand's domain rather than an empty string, so
    // a canonical tag is always well-formed even when nothing is configured.
    canonicalDomain: fallbackHost ?? BRANDS[FALLBACK_BRAND].canonicalDomain,
  };
}

/**
 * The brand shape the client is given: a subset.
 *
 * The client has no business knowing the From address or the Reply-To, and
 * shipping them would put a working mailbox in the bundle for a scraper to
 * find. The support address is public anyway, so it stays.
 */

/**
 * The colours an email or an exported document is painted with.
 *
 * Email and print cannot read the theme. An email client strips <style>,
 * ignores @font-face and does not implement custom properties, and an export
 * opens in a window with none of the application's CSS, so both renderers
 * carry literal values. That is why these are here: brand.ts and the theme
 * files are the two places a brand colour is allowed to live, and a hex code
 * in a renderer is correct for the brand it was picked for and wrong for the
 * other one. Six renderers carried 137 of them.
 *
 * Roles rather than colours, so a renderer names what a value is for and never
 * what it looks like.
 */
export interface EmailPalette {
  /** The masthead band. Deep on both brands, though "deep" differs. */
  ink: string;
  /** Text on `ink`. */
  onInk: string;
  /** Behind the card. */
  paper: string;
  /** The card itself. */
  surface: string;
  /** Body copy. */
  text: string;
  /** Secondary copy: labels, captions, the footer. */
  muted: string;
  /** Tertiary copy on `surface`: captions, the small print under a figure. */
  faint: string;
  /**
   * Tertiary copy on `ink`, which is a different problem and needs its own
   * value. One token served both while there was one brand, because Zane's
   * #94A3B8 happens to read on white and on near-black alike. The same trick
   * does not work on a mid-brown masthead: the equivalent sand grey measured
   * 2.12:1 there.
   */
  onInkMuted: string;
  /** Hairlines. */
  rule: string;
  /** The one button. */
  accent: string;
  /** Text on `accent`. */
  onAccent: string;
  /** RAG, as foreground, tint and hairline. */
  red: string;
  redSurface: string;
  redRule: string;
  amber: string;
  amberSurface: string;
  amberRule: string;
  green: string;
  greenSurface: string;
  greenRule: string;
}

export type PublicBrand = Omit<
  Brand,
  "fromAddress" | "replyTo" | "cookieDomain" | "hosts"
>;

export function publicBrand(brand: Brand): PublicBrand {
  const {
    fromAddress: _from,
    replyTo: _reply,
    cookieDomain: _cookie,
    hosts: _hosts,
    ...rest
  } = brand;
  return rest;
}

// ── Packages ────────────────────────────────────────────────────────────────

/**
 * The package a company account holds, from whatever the database has.
 *
 * Existing accounts predate the field, so they read back as `""` or
 * `undefined`, and both mean "everything": a company that was using the
 * product before packages existed must not lose a page because a flag was
 * added. That is why the default is `both` and not the serving brand's
 * default, which would silently take the playbook away from every existing
 * account the moment someone opened the business host.
 *
 * An unrecognised value also falls through to `both` rather than throwing. A
 * typo in one row should not lock a customer out of their own contracts; it
 * should show up as a customer seeing too much, which is visible and fixable.
 */
export function packageOf(value: string | null | undefined): PackageId {
  const v = value?.trim().toLowerCase();
  if (v === "legal" || v === "business" || v === "both") return v;
  return "both";
}

/** The features a package grants. One place, read by the server and the client. */
export interface PackageFeatures {
  /**
   * The executive surface: the Portfolio Risk page and the board pack and
   * monthly report exports on it.
   *
   * Note there is no `/executive` route in this app and never has been. The
   * executive surface is Portfolio plus its two export buttons, so that is
   * what this gates. Gating a route that does not exist would have looked
   * like a feature flag and done nothing.
   */
  executive: boolean;
  /** Bulk review: reviewing a batch of contracts in one pass. */
  bulkReview: boolean;
  /** Authoring and editing playbook positions. */
  playbookEditing: boolean;
}

/**
 * Which brand to write to a company as, when there is no request to read.
 *
 * Every brand decision on a request comes from the Host. Mail does not have
 * one: a scheduled report runs from a timer, and an approval request can be
 * raised by the inbound-email pipeline, so neither has a Host to resolve. The
 * company's package is the only signal available, and it is a reasonable one,
 * since a business-package account bought the business product and should not
 * receive post from the legal brand.
 *
 * A "both" account gets the legal brand, because something must be chosen and
 * that is the established one. If a company ever needs its mail branded
 * against the package it did not default to, that is a stored preference on
 * the company record, not a cleverer guess here.
 */
export function brandForPackage(pkg: PackageId): BrandId {
  return pkg === "business" ? "business" : "legal";
}

export function featuresFor(pkg: PackageId): PackageFeatures {
  return {
    executive: pkg === "business" || pkg === "both",
    bulkReview: pkg === "legal" || pkg === "both",
    playbookEditing: pkg === "legal" || pkg === "both",
  };
}

/** Every https origin this deployment answers for, for the CORS allowlist. */
export function brandOrigins(): string[] {
  const all = [...hostsFor("legal"), ...hostsFor("business")];
  return all.map((h) => `https://${h}`);
}
