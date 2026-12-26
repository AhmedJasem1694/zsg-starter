/**
 * Which origins may call the API with credentials.
 *
 * Extracted from the inline callback in server/index.ts because the rule it
 * encodes had a bug that was invisible where it sat: enforcement of the
 * allowlist was conditional on FRONTEND_URL being set.
 *
 * FRONTEND_URL means "the browser app is served from a different origin than
 * this API". That is a deployment shape, and it was being used as a switch for
 * whether cross-origin requests are checked at all, which is a security
 * control. The two have nothing to do with each other. A same-origin
 * deployment, which is what this is, would unset the variable to get
 * sameSite=lax cookies back and silently also turn the allowlist off, ending
 * up with `Access-Control-Allow-Origin: <any>` and `credentials: true` in
 * production.
 *
 * So: in production the allowlist is always enforced. FRONTEND_URL only
 * contributes an entry to it. In development everything is allowed, because a
 * developer may be serving the client from any port.
 *
 * Note this is not the CSRF boundary and was never load-bearing as one. CORS
 * does not preflight simple requests, so a cross-site form POST reaches the
 * route regardless of what is allowed here. The cookie's SameSite attribute is
 * what actually stops the browser attaching credentials to such a request.
 * See cookieOpts() in server/routes.ts.
 */

import { brandOrigins } from "../../shared/brand.js";

/**
 * Where a developer serves the client from. Not deployment secrets, and not
 * reachable in production, where NODE_ENV gates the fall-through below.
 */
const DEV_ORIGINS = ["http://localhost:3000", "http://localhost:5173"];

/**
 * The full allowlist: every host either brand answers on, plus a
 * separately-hosted frontend when there is one.
 *
 * The product hosts come from the brand config rather than being listed again
 * here. Both brands are named explicitly, one origin at a time; adding a
 * second brand is deliberately not the same as allowing any origin, and a
 * wildcard over `*.up.railway.app` would let every project on the platform
 * call this API with credentials.
 */
export function allowedOrigins(): string[] {
  const frontend = process.env.FRONTEND_URL?.trim();
  const base = [...brandOrigins(), ...DEV_ORIGINS];
  return frontend ? [frontend, ...base] : base;
}

/**
 * @param origin  The request's Origin header. Undefined for same-origin
 *                requests, curl, and server-to-server callers such as the
 *                Mailgun, Google and Microsoft webhooks, all of which must
 *                continue to work.
 */
export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (allowedOrigins().includes(origin)) return true;
  // Development only. A deployment never falls through to here.
  return process.env.NODE_ENV !== "production";
}
