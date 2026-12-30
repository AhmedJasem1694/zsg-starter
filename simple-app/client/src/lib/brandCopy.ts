/**
 * The serving brand's name and support address, for use inside copy.
 *
 * ── Why this exists ───────────────────────────────────────────────────────
 *
 * The product name was written into about four hundred strings across the
 * site and the application. Every one of them was correct while there was one
 * brand, and every one of them was wrong the moment there were two: a visitor
 * on the business host read the Vidimus wordmark above "Sign in to Zane", and
 * the business homepage argued its case under the other brand's name
 * throughout.
 *
 * Copy lives in `client/src/content/`, which is plain modules rather than
 * components, so there is no hook to read and no context to thread. These are
 * plain values, and copy interpolates them.
 *
 * ── The ordering this depends on ──────────────────────────────────────────
 *
 * `window.__BRAND__` is written by an inline classic script that the server
 * substitutes into the HTML. In the built page that script tag appears *after*
 * the bundle's `<script type="module">`, which looks like a race and is not
 * one: module scripts are deferred by specification and run after the document
 * is parsed, while a classic inline script runs during parsing. So the brand
 * is always set before any module here evaluates.
 *
 * That guarantee is load bearing. If the bundle's script tag ever becomes
 * `async`, or the brand starts being fetched rather than injected, these
 * resolve to the fallback brand and every interpolated name on the page is
 * quietly wrong. `brand()` warns once in the console when it falls back, which
 * is the signal to look here. There is a test for the ordering in
 * `server/lib/__tests__/brandHtml.test.ts`.
 */

import { brand } from "./brand";

/**
 * What to call the product in a sentence. "Zane" or "Vidimus".
 *
 * Read once: the brand is fixed for the lifetime of a page, decided by the
 * host the request arrived on, and cannot change without a navigation.
 */
export const BRAND = brand().name;

/** Where a reader is told to write. Per brand, because the brands differ. */
export const SUPPORT_EMAIL = brand().supportEmail;

/**
 * The possessive, which English spells differently depending on the name.
 *
 * Neither current brand ends in s, so both take 's. This exists so that copy
 * does not hard-code the apostrophe in a way that has to be revisited the
 * first time a brand name does end in one.
 */
export const BRAND_POSSESSIVE = BRAND.endsWith("s") ? `${BRAND}'` : `${BRAND}'s`;
