/**
 * robots.txt and sitemap.xml, rendered per brand.
 *
 * These were static files under client/public, which worked while one
 * deployment meant one hostname and broke the moment it did not. Served as
 * files, the business host told every crawler that its sitemap lived at
 * www.zanelegal.ai, and that sitemap listed only the legal brand's URLs. A
 * crawler following it would index the legal site twice and the business site
 * never.
 *
 * They cannot vary by host as files, so they are routes. Registered before
 * express.static, because express.static would otherwise answer first with the
 * files still on disk.
 *
 * The content is otherwise unchanged from the files they replace: the same
 * allow and disallow rules, the same three pages. Only the origin moves.
 */

import type { Express, Request, Response } from "express";
import { canonicalOrigin } from "./canonicalOrigin.js";

/**
 * The pages that are finished and meant to be found.
 *
 * The legal pages are listed because they must be reachable, even while they
 * carry their draft banner. Both brands advertise the same set: they are the
 * same application, and the pages exist on both hosts.
 */
const PAGES: Array<{ path: string; changefreq: string; priority: string }> = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/terms", changefreq: "yearly", priority: "0.3" },
];

/**
 * Everything behind a login is not crawlable: those routes render nothing
 * without a session, so indexing them produces empty results and leaks the
 * shape of the application for no benefit.
 */
const DISALLOW = [
  "/app/",
  "/api/",
  "/login",
  "/register",
  "/onboarding",
  "/dashboard",
  "/review/",
];

const ALLOW = ["/$", "/privacy", "/terms", "/security", "/resources", "/case-study"];

export function renderRobots(origin: string): string {
  return [
    "# The public marketing site is crawlable. Everything behind a login is not:",
    "# those routes render nothing without a session, so indexing them produces",
    "# empty results and leaks the shape of the application for no benefit.",
    "",
    "User-agent: *",
    ...ALLOW.map((p) => `Allow: ${p}`),
    ...DISALLOW.map((p) => `Disallow: ${p}`),
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

export function renderSitemap(origin: string): string {
  const urls = PAGES.map(
    ({ path, changefreq, priority }) =>
      `  <url>\n` +
      `    <loc>${origin}${path}</loc>\n` +
      `    <changefreq>${changefreq}</changefreq>\n` +
      `    <priority>${priority}</priority>\n` +
      `  </url>`,
  ).join("\n");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<!-- Rendered per brand from server/lib/seoFiles.ts. Editing a static file\n` +
    `     under client/public will do nothing: this route answers first. -->\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urls}\n` +
    `</urlset>\n`
  );
}

/**
 * Registers both routes.
 *
 * Call before express.static. The origin comes from canonicalOrigin, so each
 * brand advertises the address it should be indexed under rather than the host
 * the request happened to arrive on: a crawler reaching app.zanelegal.ai is
 * pointed at www, which is the same answer the canonical tag gives it.
 */
export function registerSeoFiles(app: Express): void {
  app.get("/robots.txt", (req: Request, res: Response) => {
    res.type("text/plain").send(renderRobots(canonicalOrigin(req)));
  });

  app.get("/sitemap.xml", (req: Request, res: Response) => {
    res.type("application/xml").send(renderSitemap(canonicalOrigin(req)));
  });
}
