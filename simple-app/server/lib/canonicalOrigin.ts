/**
 * The origin used for canonical and Open Graph URLs.
 *
 * This used to come from APP_URL, which was the wrong source twice over.
 *
 * First, APP_URL answers a different question. It is the origin used to build
 * links inside emails, so it must be a host that resolves and that a recipient
 * can click. A canonical tag answers "of the several addresses this page is
 * reachable at, which is the one search engines should index". Those happen to
 * coincide on a healthy deployment and came apart on this one: APP_URL points
 * at the apex, which does not resolve, so the site advertised an unreachable
 * canonical and share cards pointed at an image nobody could fetch.
 *
 * Second, the preferred public host is not a deployment secret. It is a fixed
 * product fact, in the same category as the allowedOrigins list in
 * server/index.ts, which already names these hosts in source. Putting it in an
 * environment variable bought nothing and cost several deploys when the
 * variable turned out to be set in four different places.
 *
 * So: every host a brand answers on canonicalises to that brand's domain, and
 * anything else, a preview deployment or localhost, canonicalises to itself.
 * SITE_URL remains as an override for a deployment that genuinely needs one.
 *
 * The hosts themselves are no longer listed here. Since this deployment serves
 * two brands they live in shared/brand.ts, which is the one place that knows
 * which host is which; a second list here could only ever disagree with it.
 */

import type { Request } from "express";
import {
  BRANDS,
  FALLBACK_BRAND,
  businessHost,
  matchBrandId,
  type BrandId,
} from "../../shared/brand.js";

/**
 * The address the legal brand should be indexed under.
 *
 * The fallback brand is configured with a real domain, so the `??` never
 * fires; it is there so that this cannot silently become "https://null" if
 * someone later sets that brand's canonicalDomain to null.
 */
const PREFERRED_ORIGIN = `https://${BRANDS[FALLBACK_BRAND].canonicalDomain ?? "www.zanelegal.ai"}`;

const stripTrailingSlashes = (s: string) => s.replace(/\/+$/, "");

/**
 * @param req  Used only to read the host. Omit it and the legal brand's origin
 *             is returned, which is the right answer when there is no request,
 *             for example when generating something at build time.
 */
export function canonicalOrigin(req?: Request): string {
  const override = process.env.SITE_URL?.trim();
  if (override) return stripTrailingSlashes(override);

  const host = req?.get("host")?.trim().toLowerCase();
  if (!host) return PREFERRED_ORIGIN;

  /**
   * A host this deployment recognises canonicalises to its brand's domain, so
   * that the several addresses one brand answers on collapse to the one that
   * should be indexed. This is why the aliases are no longer listed here: the
   * brand config already names every host, and naming them twice meant the two
   * lists could disagree.
   *
   * Note that app.zanelegal.ai and the Railway hostname both now point at www.
   * The Railway hostname previously declared itself canonical and competed
   * with www for the same pages, which was a bug rather than a decision.
   */
  const id = matchBrandId(host);
  if (id) {
    const domain = BRANDS[id].canonicalDomain;
    if (domain) return `https://${domain}`;
    // A brand with no domain of its own falls through: it is canonical unto
    // itself, on whichever host it is currently reachable at.
  }

  // A preview deployment or local run is canonical unto itself. Anything else
  // would tell a crawler to index an address this response did not come from.
  const protocol = req?.protocol === "http" ? "http" : "https";
  return `${protocol}://${host}`;
}

export const PREFERRED_PUBLIC_ORIGIN = PREFERRED_ORIGIN;

// ── Links inside emails ───────────────────────────────────────────────────────

let warnedAboutAppUrl = false;
const warnedAboutBrandHost = new Set<BrandId>();

/**
 * Origin for links inside emails: approval requests, review links, drafts,
 * the monthly report.
 *
 * Not the same as canonicalOrigin. That one answers which address should be
 * indexed; this one has to be an address a recipient can click, which is a
 * lower bar and a different failure mode.
 *
 * This used to rewrite one known-dead host. APP_URL was set to the apex, which
 * has no DNS record for this deployment, so every link built on it arrived
 * dead, and correcting the variable meant first finding which of four places
 * it was set in. The rewrite kept approval links working while that was sorted
 * out. APP_URL is now correct at source, so it is gone: kept any longer it
 * would mask the next misconfiguration rather than surface it, and it never
 * covered the OAuth and webhook callback URLs that read APP_URL directly, so
 * it was never the whole fix.
 *
 * What remains is validation, which is not the same thing. A missing or
 * malformed APP_URL still falls back to the preferred origin in production
 * rather than emitting a broken link, and says so once. A host that resolves
 * to nothing is now somebody's job to fix, not this function's to paper over.
 *
 * @param brandId  Which brand is sending. APP_URL is a single value and names
 *                 the legal brand; any other brand takes its links from its
 *                 own configured host instead. Defaulted rather than required
 *                 so that callers with no brand in hand, such as a scheduled
 *                 job, keep working unchanged.
 */
export function emailLinkOrigin(brandId: BrandId = FALLBACK_BRAND): string {
  if (brandId !== FALLBACK_BRAND) {
    const host = BRANDS[brandId].canonicalDomain ?? businessHost();
    if (host) return `https://${host}`;
    // Nothing configured for this brand. Falling through to the default sends
    // a recipient to the other brand's site, which is wrong but recoverable;
    // emitting no link at all is not. Said out loud because the alternative is
    // a wrong link nobody can account for.
    if (!warnedAboutBrandHost.has(brandId)) {
      warnedAboutBrandHost.add(brandId);
      console.warn(
        `[email] No host configured for the ${brandId} brand (BUSINESS_HOST is unset). ` +
        `Links in ${brandId} email will point at the ${FALLBACK_BRAND} brand.`,
      );
    }
  }

  const raw = process.env.APP_URL?.trim();

  if (!raw) {
    // Local development wants localhost; a deployment never does.
    return process.env.NODE_ENV === "production"
      ? PREFERRED_ORIGIN
      : "http://localhost:3000";
  }

  try {
    const { protocol } = new URL(raw);
    // A URL parses but is useless in an inbox unless a mail client will make
    // it clickable, so the scheme is checked rather than assumed.
    if (protocol !== "https:" && protocol !== "http:") {
      throw new Error(`unsupported scheme ${protocol}`);
    }
  } catch (err) {
    if (!warnedAboutAppUrl) {
      warnedAboutAppUrl = true;
      console.warn(
        `[email] APP_URL is not a usable URL (${raw}: ${(err as Error).message}). ` +
        `Using ${PREFERRED_ORIGIN} for links.`,
      );
    }
    return PREFERRED_ORIGIN;
  }

  return stripTrailingSlashes(raw);
}
