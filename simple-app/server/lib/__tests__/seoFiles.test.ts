/**
 * What each brand tells a crawler.
 *
 * This exists because the static versions were wrong and nothing caught it.
 * Served as files, both hosts returned the legal brand's robots.txt, so the
 * business host advertised a sitemap on a domain it does not own, listing
 * pages it does not serve. A crawler following that would have indexed the
 * legal site twice and the business site never, and the only symptom would
 * have been the business brand quietly failing to appear in search.
 */

import { describe, expect, it } from "vitest";
import { renderRobots, renderSitemap } from "../seoFiles";

const LEGAL = "https://www.zanelegal.ai";
const BUSINESS = "https://zsg-starter-production-46715e95.up.railway.app";

describe("robots.txt", () => {
  it("points each brand at its own sitemap", () => {
    expect(renderRobots(LEGAL)).toContain(`Sitemap: ${LEGAL}/sitemap.xml`);
    expect(renderRobots(BUSINESS)).toContain(`Sitemap: ${BUSINESS}/sitemap.xml`);
  });

  it("never points one brand at the other's domain", () => {
    // The exact bug. The business host used to send crawlers to www.
    expect(renderRobots(BUSINESS)).not.toContain("zanelegal.ai");
  });

  it("keeps everything behind a login out of the index", () => {
    const robots = renderRobots(LEGAL);
    for (const path of ["/app/", "/api/", "/login", "/dashboard", "/review/"]) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
  });

  it("still allows the public pages", () => {
    const robots = renderRobots(LEGAL);
    for (const path of ["/$", "/privacy", "/terms", "/security"]) {
      expect(robots).toContain(`Allow: ${path}`);
    }
  });
});

describe("sitemap.xml", () => {
  it("lists each brand's pages on that brand's own origin", () => {
    const sitemap = renderSitemap(BUSINESS);
    expect(sitemap).toContain(`<loc>${BUSINESS}/</loc>`);
    expect(sitemap).toContain(`<loc>${BUSINESS}/privacy</loc>`);
    expect(sitemap).toContain(`<loc>${BUSINESS}/terms</loc>`);
    expect(sitemap).not.toContain("zanelegal.ai");
  });

  it("advertises the same pages on both brands", () => {
    /**
     * They are the same application: /privacy exists on both hosts, so both
     * sitemaps list it. What differs is only the origin it is listed under.
     */
    const paths = (origin: string) =>
      [...renderSitemap(origin).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) =>
        m[1]!.replace(origin, ""),
      );
    expect(paths(LEGAL)).toEqual(paths(BUSINESS));
  });

  it("is well-formed enough to parse", () => {
    const sitemap = renderSitemap(LEGAL);
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(sitemap.trimEnd().endsWith("</urlset>")).toBe(true);
    // Every <url> opened is closed.
    const opens = (sitemap.match(/<url>/g) ?? []).length;
    const closes = (sitemap.match(/<\/url>/g) ?? []).length;
    expect(opens).toBe(closes);
    expect(opens).toBeGreaterThan(0);
  });

  it("lists no route that robots.txt disallows", () => {
    /**
     * The two files contradicting each other is a real and easy mistake: a
     * page added to the sitemap that robots also blocks tells a crawler to
     * index something it is forbidden to fetch.
     */
    const robots = renderRobots(LEGAL);
    const disallowed = [...robots.matchAll(/^Disallow: (.+)$/gm)].map((m) => m[1]!);
    const listed = [...renderSitemap(LEGAL).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) =>
      m[1]!.replace(LEGAL, ""),
    );
    for (const path of listed) {
      for (const blocked of disallowed) {
        expect(path.startsWith(blocked)).toBe(false);
      }
    }
  });
});
