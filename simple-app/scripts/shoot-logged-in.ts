/**
 * Screenshots the signed-in app on each brand.
 *
 *   npx tsx scripts/shoot-logged-in.ts --base http://127.0.0.1:3123 \
 *     --host localhost:3123 --host business.localhost:3123
 *
 * Companion to verify-login.ts, which proves the cookie works at the protocol
 * level. This proves the application renders behind it: the nav, the brand and
 * the data a signed-in person actually sees.
 *
 * The session cookie is obtained by logging in over HTTP and then installed
 * through CDP rather than by driving the login form. Two reasons: the form
 * would need a password typed into a page, and the cookie the login response
 * sets carries a Domain the browser will not accept for a localhost origin,
 * which is a local-testing artefact rather than a product bug. Installing the
 * token directly tests the thing in question, which is whether the server
 * accepts a session and renders the signed-in app for it.
 *
 * Writes a user and deletes it again. Point this at a local run.
 */

import crypto from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import { pb, initPocketBase } from "../server/pb.js";
import { launchChrome, sleep } from "./lib/cdp";

const OUT = process.env.OUT ?? "/tmp/logged-in-shots";

function args(flag: string, argv: string[]): string[] {
  const out: string[] = [];
  argv.forEach((a, i) => {
    if (a === flag && argv[i + 1]) out.push(argv[i + 1]!);
  });
  return out;
}

/** Logs in with a real Host header and returns the raw token cookie value. */
function login(base: string, host: string, email: string, password: string): Promise<string> {
  const url = new URL("/api/auth/login", base);
  const body = JSON.stringify({ email, password });
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port || 80,
        path: url.pathname,
        method: "POST",
        // Host is a forbidden header for fetch; node:http sends it verbatim.
        headers: {
          Host: host,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        setHost: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const raw = res.headers["set-cookie"] ?? [];
          const list = Array.isArray(raw) ? raw : [raw];
          const token = list.find((c) => c.startsWith("token="));
          if (res.statusCode !== 200 || !token) {
            reject(new Error(`login on ${host}: HTTP ${res.statusCode} ${Buffer.concat(chunks).toString().slice(0, 160)}`));
            return;
          }
          resolve(token.split(";")[0]!.slice("token=".length));
        });
      },
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

const PAGES: Array<[string, string]> = [
  ["portfolio", "/app/legal/portfolio"],
  ["timings", "/app/legal/timings"],
];

async function main() {
  const argv = process.argv.slice(2);
  const base = args("--base", argv)[0] ?? "http://127.0.0.1:3123";
  const hosts = args("--host", argv);
  if (hosts.length === 0) throw new Error("Pass at least one --host");

  fs.mkdirSync(OUT, { recursive: true });

  const email = `shot-${Date.now()}@example.test`;
  const password = crypto.randomBytes(24).toString("base64url");
  await initPocketBase();
  const user = await pb.collection("users").create({
    email,
    emailVisibility: true,
    password,
    passwordConfirm: password,
    name: "Screenshot Session",
  });

  const session = await launchChrome(9466, 1440, 1000);
  const { cdp } = session;
  try {
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");

    for (const host of hosts) {
      const token = await login(base, host, email, password);
      const origin = `http://${host}`;

      // Installed for the origin the browser will actually visit, so the
      // Domain mismatch that only exists under localhost cannot get in the way.
      await cdp.send("Network.setCookie", {
        name: "token",
        value: token,
        domain: host.split(":")[0]!,
        path: "/",
        httpOnly: true,
      });

      for (const [label, route] of PAGES) {
        await cdp.send("Page.navigate", { url: origin + route });
        await sleep(3500);

        /**
         * Expand every collapsed nav group before looking.
         *
         * The sidebar opens only the group containing the current route, so a
         * screenshot taken as-is shows two collapsed headings and proves
         * nothing about what is inside them. Bulk Review lives under
         * Contracts, which is exactly the item a package is meant to remove.
         */
        await cdp.send("Runtime.evaluate", {
          expression: `Array.from(document.querySelectorAll('aside nav button[aria-expanded="false"]')).forEach(b => b.click())`,
        });
        await sleep(600);

        const probe = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          expression: `JSON.stringify({
            brand: (window.__BRAND__ || {}).id || null,
            wordmark: (window.__BRAND__ || {}).wordmark || null,
            path: location.pathname,
            h1: (document.querySelector('h1') || {}).innerText || null,
            nav: Array.from(document.querySelectorAll('nav a, aside a')).map(a => a.innerText.trim()).filter(Boolean)
          })`,
          returnByValue: true,
        });
        const info = JSON.parse(probe.result.value) as {
          brand: string | null;
          wordmark: string | null;
          path: string;
          h1: string | null;
          nav: string[];
        };

        const shot = await cdp.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
        const file = path.join(OUT, `${info.brand ?? "unknown"}-${label}.png`);
        fs.writeFileSync(file, Buffer.from(shot.data, "base64"));

        console.log(`${host}  ${route}`);
        console.log(`  brand    ${info.brand} (${info.wordmark})`);
        console.log(`  landed   ${info.path}${info.path === route ? "" : "   <- REDIRECTED"}`);
        console.log(`  h1       ${(info.h1 ?? "(none)").replace(/\s+/g, " ").slice(0, 70)}`);
        console.log(`  nav      ${info.nav.join(" · ").slice(0, 150)}`);
        console.log(`  shot     ${path.basename(file)}\n`);
      }
    }
  } finally {
    session.stop();
    await pb.collection("users").delete(user.id).catch(() => {});
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("FAILED:", (err as Error)?.message ?? err);
    process.exit(1);
  });
