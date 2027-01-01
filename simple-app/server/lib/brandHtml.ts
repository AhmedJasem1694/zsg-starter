/**
 * Per-request substitution of brand values into index.html.
 *
 * This is the whole server-to-client brand channel, and it is a string replace
 * rather than an endpoint on purpose.
 *
 * The alternative was `GET /api/brand`, fetched on mount. That would have put
 * the brand behind a round trip, which means the first paint happens before
 * the brand is known: the wordmark would arrive a beat late, or the page would
 * hold a spinner to avoid showing the wrong one. Worse, the crawler that reads
 * the title and the Open Graph tags never runs the fetch at all, so the share
 * card and the search result would carry whichever brand was baked into the
 * file. The tags have to be right in the HTML as served, and once they are,
 * handing the client the same values costs nothing.
 *
 * Caching is by origin and brand together. Both hosts of one brand resolve to
 * the same canonical origin, so origin alone would be enough today, and will
 * stop being enough the moment two brands share one. The key is cheap.
 */

import type { Request } from "express";
import { canonicalOrigin } from "./canonicalOrigin.js";
import { publicBrand, resolveBrand, type PublicBrand } from "../../shared/brand.js";

/**
 * Escapes a value for an HTML attribute.
 *
 * Brand values come from source, not from a request, so nothing here is
 * attacker-controlled today. It is done anyway because the cost is one pass
 * and the failure mode otherwise is an apostrophe in a brand name quietly
 * truncating a meta tag.
 */
function attr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Serialises the brand for the inline script tag.
 *
 * `<` is escaped to its unicode form because a `</script>` appearing inside a
 * JSON string would end the script element early: the HTML parser does not
 * know it is inside a string literal. Again, not reachable from a request, but
 * this is the one line that makes it not matter whether it ever becomes so.
 */
function inlineJson(brand: PublicBrand): string {
  return JSON.stringify(brand).replaceAll("<", "\\u003c");
}

/** The script that hands the client its brand, injected before the bundle. */
function brandScript(brand: PublicBrand): string {
  return `<script>window.__BRAND__=${inlineJson(brand)};</script>`;
}


/**
 * The faces a brand paints its first screen with, preloaded.
 *
 * Per brand because the two share none: Zane is Satoshi and Source Serif 4,
 * Vidimus is Inter and Fraunces. Preloading both sets would fetch the other
 * brand's fonts before first paint for no reason.
 *
 * Only the faces that paint above the fold are listed. The rest are declared
 * in index.css and fetched when something needs them.
 */
const PRELOADS: Record<string, string[]> = {
  zane: [
    "/fonts/Satoshi-Variable.woff2",
    "/fonts/SourceSerif4-Variable.woff2",
    "/fonts/Syncopate-700.woff2",
  ],
  vidimus: ["/fonts/Inter-Variable.woff2", "/fonts/Fraunces-Variable.woff2"],
};

function fontPreloads(theme: string): string {
  return (PRELOADS[theme] ?? PRELOADS["zane"]!)
    .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin />`)
    .join("\n    ");
}

const cache = new Map<string, string>();

/**
 * @param template  index.html as read from disk.
 * @param req       Used only to read the host and protocol.
 * @param cache_     Whether the result may be cached by origin and brand.
 *                   False in development, where the template is re-read every
 *                   request and carries a fresh cache-busting id on the module
 *                   script: caching would pin the first request's id forever
 *                   and HMR would stop arriving.
 */
export function renderBrandedHtml(
  template: string,
  req: Request,
  { cacheable = true }: { cacheable?: boolean } = {},
): string {
  const origin = canonicalOrigin(req);
  const brand = resolveBrand(req.get("host"));

  const key = `${brand.id}|${origin}`;
  const hit = cacheable ? cache.get(key) : undefined;
  if (hit) return hit;

  const html = template
    .replaceAll("__SITE_URL__", origin)
    .replaceAll("__BRAND_TITLE__", attr(brand.title))
    .replaceAll("__BRAND_DESCRIPTION__", attr(brand.description))
    .replaceAll("__BRAND_NAME__", attr(brand.name))
    .replaceAll("__BRAND_THEME__", `theme-${brand.theme}`)
    .replaceAll("__BRAND_THEME_COLOR__", attr(brand.themeColor))
    .replaceAll("__BRAND_FONT_PRELOADS__", fontPreloads(brand.theme))
    .replaceAll("__BRAND_OG_IMAGE_ALT__", attr(brand.ogImageAlt))
    .replaceAll("__BRAND_OG_IMAGE__", attr(brand.ogImage))
    .replaceAll("__BRAND_FAVICON__", attr(brand.favicon))
    .replaceAll("__BRAND_ICON_32__", attr(brand.icon32))
    .replaceAll("__BRAND_APPLE_ICON__", attr(brand.appleTouchIcon))
    .replaceAll("__BRAND_MANIFEST__", attr(brand.manifest))
    // Injected rather than templated into a placeholder in the file, so that
    // index.html opened directly, by a test or a developer, is still valid
    // HTML with no stray token in the body.
    .replace("<div id=\"root\"></div>", `<div id="root"></div>\n    ${brandScript(publicBrand(brand))}`);

  if (cacheable) cache.set(key, html);
  return html;
}

/** Test seam: the cache outlives a changed BUSINESS_HOST otherwise. */
export function clearBrandHtmlCache(): void {
  cache.clear();
}
