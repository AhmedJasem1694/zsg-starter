/**
 * The brand this page was served as.
 *
 * Read from `window.__BRAND__`, which the server writes into the HTML from the
 * request's Host. The client does not resolve the brand and must not: see the
 * note at the top of shared/brand.ts. In particular it must not read
 * `window.location.hostname`, which would be a second resolver to keep in step
 * with the first, and which gets the answer wrong for every alias the server
 * knows about and the client does not.
 *
 * So this module reads one value and does no logic. If that value is missing,
 * something has gone wrong upstream, and the fallback below is damage control
 * rather than a supported path.
 */

import {
  BRANDS,
  FALLBACK_BRAND,
  publicBrand,
  type BrandId,
  type PublicBrand,
} from "../../../shared/brand";

declare global {
  interface Window {
    __BRAND__?: PublicBrand;
  }
}

/**
 * What to show when the server did not inject a brand.
 *
 * Reachable in exactly two situations: a test that renders a component without
 * the surrounding HTML, and a static file server that returns index.html
 * without going through renderBrandedHtml. Both deserve a usable page rather
 * than a crash, and the legal brand is the same fallback the server applies to
 * an unrecognised host, so the two agree.
 *
 * Note this is derived from the shared config rather than being a second copy
 * of the values. A hand-written fallback here is how the client ends up
 * showing a brand name the server stopped using.
 */
const FALLBACK: PublicBrand = publicBrand(BRANDS[FALLBACK_BRAND]);

let warned = false;

export function brand(): PublicBrand {
  const injected = typeof window !== "undefined" ? window.__BRAND__ : undefined;
  if (injected) return injected;

  if (!warned && typeof console !== "undefined") {
    warned = true;
    // Once, and only in the browser. A missing brand is a server-side
    // misconfiguration that the page cannot fix, so this is a breadcrumb for
    // whoever is looking at the console, not an error to handle.
    console.warn(
      "[brand] window.__BRAND__ was not set; falling back to the " +
        `${FALLBACK_BRAND} brand. The HTML did not come through renderBrandedHtml.`,
    );
  }
  return FALLBACK;
}

/** Convenience for the common case of branching on which brand is serving. */
export function brandId(): BrandId {
  return brand().id;
}

/**
 * The brand, as a hook-shaped read.
 *
 * Not a React context, and not state. The brand is fixed for the lifetime of
 * the document: it was decided before the HTML was sent and cannot change
 * without a navigation. A context provider would imply it can change and would
 * add a re-render path that nothing ever triggers.
 */
export function useBrand(): PublicBrand {
  return brand();
}
