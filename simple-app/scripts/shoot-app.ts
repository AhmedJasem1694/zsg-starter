/**
 * Screenshots every authenticated route, at every width, signed in.
 *
 *   OUT=/tmp/shots/before npx tsx scripts/shoot-app.ts --base http://127.0.0.1:3123
 *
 * Built for the design pass: run it once before touching anything, once after,
 * and diff the two folders. That is the only way to tell a deliberate change
 * from an accidental one across fifteen screens.
 *
 * ── Why it signs itself in ─────────────────────────────────────────────────
 *
 * Every screen worth looking at is behind auth, and the interesting ones are
 * behind seeded data as well. The session is obtained by logging in over HTTP
 * and installing the cookie through CDP, rather than by driving the login
 * form: the form would need a password typed into a page, and the cookie the
 * login response sets carries a Domain the browser will not accept for a
 * localhost origin. Installing the token directly tests what matters here,
 * which is what the signed-in app looks like.
 *
 * Creates a throwaway user and deletes it afterwards. Point it at a local run.
 */

import crypto from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import { pb, initPocketBase } from "../server/pb.js";
import { launchChrome, sleep } from "./lib/cdp";

const WIDTHS = [1440, 1024];

/**
 * Route ids are resolved from the seed at run time rather than hardcoded, so
 * this keeps working when the demo data is reseeded with new ids.
 */
async function routes(): Promise<Array<[string, string]>> {
  const docs = (await pb.collection("uploaded_documents").getFullList({
    filter: 'status = "COMPLETE"',
    sort: "+id",
  })) as Array<Record<string, unknown> & { id: string }>;
  const doc = docs[0];
  const counterparty =
    (docs.find((d) => d["counterpartyName"])?.["counterpartyName"] as string) ?? "";

  return [
    ["dashboard", "/app/legal/dashboard"],
    ["library", "/app/legal/library"],
    ["split-view", doc ? `/app/legal/review/${doc.id}` : "/app/legal/library"],
    ["playbook", "/app/legal/playbook"],
    ["bulk-review", "/app/legal/bulk-review"],
    ["legacy-review", "/app/legal/legacy-review"],
    ["approvals", "/app/legal/approvals"],
    ["counterparty", `/app/legal/vendor/${encodeURIComponent(counterparty)}`],
    ["timings", "/app/legal/timings"],
    ["portfolio", "/app/legal/portfolio"],
    ["patterns", "/app/legal/patterns"],
    ["audit-trail", "/app/legal/audit"],
    ["team", "/app/legal/team"],
    ["briefing", "/app/legal/briefing"],
    ["settings", "/settings"],
  ];
}

/**
 * Connects by address and names the host in a header.
 *
 * Chrome resolves *.localhost to the loopback; Node's resolver does not, so
 * pointing this at the business host failed with ENOTFOUND while the browser
 * half of the same run was perfectly happy. Connecting to 127.0.0.1 and
 * setting Host explicitly works for both, and is also what makes the brand
 * resolve: the server reads the header, not the socket.
 */
function login(base: string, email: string, password: string): Promise<string> {
  const url = new URL("/api/auth/login", base);
  const body = JSON.stringify({ email, password });
  const hostHeader = url.port ? `${url.hostname}:${url.port}` : url.hostname;
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: url.port || 80,
        path: url.pathname,
        method: "POST",
        setHost: false,
        headers: {
          Host: hostHeader,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const raw = res.headers["set-cookie"] ?? [];
          const token = (Array.isArray(raw) ? raw : [raw]).find((c) => c.startsWith("token="));
          if (res.statusCode !== 200 || !token) {
            reject(new Error(`login: HTTP ${res.statusCode} ${Buffer.concat(chunks).toString().slice(0, 150)}`));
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

async function main() {
  const argv = process.argv.slice(2);
  const base = argv[argv.indexOf("--base") + 1] ?? "http://127.0.0.1:3123";
  const out = process.env.OUT ?? "/tmp/app-shots";
  fs.mkdirSync(out, { recursive: true });

  /**
   * A fixed address, not a timestamped one.
   *
   * The sidebar prints the signed-in account's email, so a unique address per
   * run makes every screenshot differ from every other screenshot whatever the
   * styling did. That turned a before/after diff into noise: all 30 files
   * differed after a change that moved nothing. Any prior account is removed
   * first so the fixed address cannot collide with itself.
   */
  const email = "screenshot@example.test";
  const password = crypto.randomBytes(24).toString("base64url");
  await initPocketBase();
  const prior = await pb
    .collection("users")
    .getFirstListItem(`email = "${email}"`)
    .catch(() => null);
  if (prior) await pb.collection("users").delete(prior.id).catch(() => {});
  const user = await pb.collection("users").create({
    email, emailVisibility: true, password, passwordConfirm: password, name: "Screenshot Session",
  });

  const list = await routes();
  const token = await login(base, email, password);
  const host = new URL(base).hostname;

  const session = await launchChrome(9510, 1440, 1000);
  const { cdp } = session;
  try {
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");
    await cdp.send("Network.setCookie", {
      name: "token", value: token, domain: host, path: "/", httpOnly: true,
    });

    for (const width of WIDTHS) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width, height: 1000, deviceScaleFactor: 1, mobile: false,
      });
      for (const [slug, route] of list) {
        await cdp.send("Page.navigate", { url: base + route });
        // Long enough for the query to resolve and the list to paint. The
        // authenticated app has no scroll-triggered animation, so there is
        // nothing to scroll into view first.
        await sleep(3200);

        const probe = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
          returnByValue: true,
          expression: `JSON.stringify({
            path: location.pathname,
            h1: (document.querySelector("h1")||{}).innerText || null,
            height: document.body.scrollHeight,
            spinners: document.querySelectorAll(".animate-spin").length
          })`,
        });
        const info = JSON.parse(probe.result.value) as {
          path: string; h1: string | null; height: number; spinners: number;
        };

        const shot = await cdp.send<{ data: string }>("Page.captureScreenshot", {
          format: "jpeg", quality: 76, captureBeyondViewport: true,
        });
        const file = path.join(out, `${slug}-${width}.jpg`);
        fs.writeFileSync(file, Buffer.from(shot.data, "base64"));

        const redirected = info.path !== route.split("?")[0] ? "  <- REDIRECTED" : "";
        const spinning = info.spinners > 0 ? `  spinners:${info.spinners}` : "";
        console.log(
          `${String(width).padEnd(5)} ${slug.padEnd(14)} ${String(info.height).padStart(5)}px  ` +
          `${(info.h1 ?? "(no h1)").slice(0, 34).padEnd(36)}${redirected}${spinning}`,
        );
      }
    }
  } finally {
    session.stop();
    await pb.collection("users").delete(user.id).catch(() => {});
  }
  console.log(`\n${list.length * WIDTHS.length} shots -> ${out}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("FAILED:", (err as Error)?.message ?? err);
    process.exit(1);
  });
