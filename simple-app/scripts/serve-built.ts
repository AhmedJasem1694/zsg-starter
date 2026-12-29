/**
 * Serves the built client with real brand resolution and no database.
 *
 * `server/index.ts` awaits `initPocketBase()` before it listens, so a stale or
 * rotated admin password in `.env` means the server never binds at all and
 * every page is unreachable. That is the right behaviour for the application,
 * whose every route reads the database, and the wrong dependency for the
 * marketing pages, which read none of it.
 *
 * So this mounts `dist/public` and runs the actual `renderBrandedHtml()` over
 * the built `index.html`. That function is the entire brand decision: it
 * resolves the brand from the `Host` header and substitutes the theme class,
 * title, description, theme colour and font preloads. Nothing about which
 * brand a visitor sees is re-implemented here.
 *
 * What it is for: screenshots, Lighthouse, and `scripts/verify-themes.ts`.
 * What it is not for: anything that signs in, because there is no API.
 *
 *   npm run build
 *   BUSINESS_HOST=business.localhost npx tsx scripts/serve-built.ts
 *
 * *.localhost resolves to 127.0.0.1 in Chrome with no /etc/hosts entry, so a
 * second brand needs no setup. Node's own resolver does not do this, which is
 * why anything connecting from Node has to use the address and set Host itself.
 */

import express from "express";
import fs from "fs";
import path from "path";
import { renderBrandedHtml } from "../server/lib/brandHtml";

/**
 * DIST points somewhere else when you are comparing two builds, which is how
 * "the legal brand renders identically before and after" gets checked rather
 * than asserted: build an old commit in a worktree and serve its dist through
 * this same script, so the only difference between the two runs is the build.
 */
const ROOT = path.resolve(process.env.DIST ?? path.resolve(import.meta.dirname, "../dist/public"));
const PORT = Number(process.env.PORT ?? 3123);

if (!fs.existsSync(path.join(ROOT, "index.html"))) {
  console.error(`No build at ${ROOT}. Run: npm run build`);
  process.exit(1);
}

const app = express();

// index: false so the catch-all below renders index.html rather than express
// serving it unsubstituted, which would ship __BRAND_THEME__ to the browser
// and leave every page on the default theme.
app.use(express.static(ROOT, { index: false }));

app.get("/api/*", (_req, res) => {
  res.status(503).json({ error: "serve-built.ts serves the client only; there is no API here" });
});

app.get("*", (req, res) => {
  const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  res.status(200).type("html").send(renderBrandedHtml(template, req, { cacheable: false }));
});

app.listen(PORT, () => {
  console.log(`built client on http://localhost:${PORT}`);
  console.log(`business brand on http://${process.env.BUSINESS_HOST ?? "(BUSINESS_HOST unset)"}:${PORT}`);
});
