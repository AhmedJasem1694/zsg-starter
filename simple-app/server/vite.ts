import express, { type Express } from "express";
import { renderBrandedHtml } from "./lib/brandHtml.js";
import { registerSeoFiles } from "./lib/seoFiles.js";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";

const viteLogger = createLogger();

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  // Ahead of Vite's static middleware, which would otherwise serve the
  // superseded files out of client/public. Dev and production disagreeing
  // about what a crawler is told is how this gets found after deploy.
  registerSeoFiles(app);

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      // Substituted here too, not only in serveStatic. Development and
      // production serving different markup is how a brand bug gets found
      // after deploy rather than before it: the tokens would render literally
      // in dev, so nobody would see the brand until it was live.
      res
        .status(200)
        .set({ "Content-Type": "text/html" })
        .end(renderBrandedHtml(page, req, { cacheable: false }));
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // Before express.static, and that order is the whole point: both files still
  // exist on disk from when one deployment meant one hostname, and static
  // would answer with the legal brand's copy on both hosts.
  registerSeoFiles(app);

  // index:false matters. express.static otherwise answers "/" with index.html
  // straight off disk, before the handler below that substitutes the brand
  // tokens, so the homepage would ship raw placeholders while every other path
  // resolved.
  app.use(express.static(distPath, { index: false }));

  /**
   * Canonical URLs, Open Graph tags and the brand itself are resolved per
   * request, in renderBrandedHtml.
   *
   * They were resolved once at boot from APP_URL. That coupled the preferred
   * public host to a variable whose real job is building email links, and it
   * meant the value could only change on a restart. Now that one deployment
   * serves two brands, resolving at boot is not merely stale but impossible:
   * which brand a response carries is not known until its Host is read.
   *
   * The substitution is a string replace on a 4 kB file, cached by origin and
   * brand, so in practice it runs once per host.
   */
  const indexPath = path.resolve(distPath, "index.html");
  let template = "";
  try {
    template = fs.readFileSync(indexPath, "utf8");
  } catch (err) {
    console.error("[static] Could not read index.html:", (err as Error)?.message);
  }

  // fall through to index.html if the file doesn't exist
  app.use("*", (req, res) => {
    if (!template) {
      res.sendFile(indexPath);
      return;
    }
    res.type("html").send(renderBrandedHtml(template, req));
  });
}
