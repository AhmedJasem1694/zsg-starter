/**
 * Proves a session works end to end on every brand's hostname.
 *
 *   npx tsx scripts/verify-login.ts --base http://127.0.0.1:3123 \
 *     --host www.zanelegal.ai --host business.localhost:3123
 *
 * ── What this is for ───────────────────────────────────────────────────────
 *
 * The auth cookie used to be pinned to `domain: ".zanelegal.ai"`. That value
 * is never sent to a host outside zanelegal.ai, and `up.railway.app` is on the
 * Public Suffix List so no Domain attribute can cover it either. The symptom
 * would have been the worst kind: login appears to succeed, and every request
 * after it arrives unauthenticated.
 *
 * Reading cookieOpts() and believing it is not the same as watching the header
 * come back. This logs in against each brand's Host, reads the real Set-Cookie
 * off the wire, and then spends the cookie on two authenticated routes to
 * prove the server accepts it rather than merely issuing it.
 *
 * ── Credentials ────────────────────────────────────────────────────────────
 *
 * The password is generated here, used over the wire to the app under test,
 * and never printed or written down.
 *
 * The account is created straight in PocketBase rather than through
 * POST /api/auth/register, because self-serve registration is disabled on this
 * deployment and answers 403. Creating it as superuser is the same thing the
 * seed scripts do. The account is deleted again at the end, so a verification
 * run leaves nothing behind that could be signed into later.
 *
 * Point this at a local run or a test environment. It writes a user.
 */

import crypto from "crypto";
import http from "http";
import https from "https";
import { pb, initPocketBase } from "../server/pb.js";

/**
 * A request that actually sends the Host header you asked for.
 *
 * `fetch` will not. Host is on the fetch spec's forbidden header list, so it
 * is dropped silently, and every request goes to whatever host is in the URL.
 * The first version of this script used fetch and reported that the business
 * hostname issued `Domain=.zanelegal.ai`, which looked exactly like the bug
 * this file exists to detect. It was not: both requests had gone to the same
 * host, so both correctly resolved to the legal brand.
 *
 * A test that cannot vary the one input it is testing is worse than no test.
 * node:http sets Host verbatim.
 */
function request(
  base: string,
  path: string,
  opts: { method?: string; host?: string; body?: string; cookie?: string } = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  const url = new URL(path, base);
  const mod = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: url.pathname + url.search,
        method: opts.method ?? "GET",
        headers: {
          ...(opts.host ? { Host: opts.host } : {}),
          ...(opts.body ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(opts.body) } : {}),
          ...(opts.cookie ? { Cookie: opts.cookie } : {}),
        },
        // The Host header is the point of this function; without this Node
        // recomputes it from hostname and quietly undoes the test.
        setHost: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    req.on("error", reject);
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

interface CookieAttrs {
  name: string;
  domain: string | null;
  path: string | null;
  httpOnly: boolean;
  secure: boolean;
  sameSite: string | null;
  maxAge: string | null;
}

function parseSetCookie(header: string): CookieAttrs {
  const [pair, ...rest] = header.split(";").map((s) => s.trim());
  const attrs = new Map(
    rest.map((a) => {
      const i = a.indexOf("=");
      return i === -1
        ? ([a.toLowerCase(), ""] as const)
        : ([a.slice(0, i).toLowerCase(), a.slice(i + 1)] as const);
    }),
  );
  return {
    name: pair!.split("=")[0]!,
    domain: attrs.get("domain") ?? null,
    path: attrs.get("path") ?? null,
    httpOnly: attrs.has("httponly"),
    secure: attrs.has("secure"),
    sameSite: attrs.get("samesite") ?? null,
    maxAge: attrs.get("max-age") ?? null,
  };
}

function args(flag: string, argv: string[]): string[] {
  const out: string[] = [];
  argv.forEach((a, i) => {
    if (a === flag && argv[i + 1]) out.push(argv[i + 1]!);
  });
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const base = args("--base", argv)[0] ?? "http://127.0.0.1:3123";
  const hosts = args("--host", argv);
  if (hosts.length === 0) throw new Error("Pass at least one --host");

  const email = `verify-${Date.now()}@example.test`;
  const password = crypto.randomBytes(24).toString("base64url");

  await initPocketBase();
  const user = await pb.collection("users").create({
    email,
    emailVisibility: true,
    password,
    passwordConfirm: password,
    name: "Login Verification",
  });
  console.log("Created a throwaway account for this run.\n");

  let failures = 0;

  for (const host of hosts) {
    console.log(`══ ${host} ══`);

    const login = await request(base, "/api/auth/login", {
      method: "POST",
      host,
      body: JSON.stringify({ email, password }),
    });

    if (login.status !== 200) {
      console.log(`  LOGIN FAILED: HTTP ${login.status} ${login.body.slice(0, 160)}\n`);
      failures++;
      continue;
    }

    const setCookie = login.headers["set-cookie"] ?? [];
    const raw = Array.isArray(setCookie) ? setCookie : [setCookie];
    const tokenCookie = raw.find((c) => c.startsWith("token="));
    if (!tokenCookie) {
      console.log("  NO token COOKIE on the login response\n");
      failures++;
      continue;
    }

    const a = parseSetCookie(tokenCookie);
    console.log(`  Set-Cookie  name=${a.name}`);
    console.log(`              Domain=${a.domain ?? "(absent, host-scoped)"}`);
    console.log(`              Path=${a.path}  HttpOnly=${a.httpOnly}  Secure=${a.secure}`);
    console.log(`              SameSite=${a.sameSite}  Max-Age=${a.maxAge}`);

    // Spend the cookie. Issuing one proves nothing; the bug this exists for
    // was a cookie that was issued and then never sent back.
    const jar = tokenCookie.split(";")[0]!;
    for (const route of ["/api/portfolio", "/api/timings"]) {
      const res = await request(base, route, { host, cookie: jar });
      let shape: string;
      try {
        const body = JSON.parse(res.body) as unknown;
        shape = Array.isArray(body)
          ? `array(${body.length})`
          : `keys: ${Object.keys(body as object).slice(0, 5).join(", ")}`;
      } catch {
        shape = res.body.slice(0, 60);
      }
      const ok = res.status === 200;
      if (!ok) failures++;
      console.log(`  ${ok ? "OK  " : "FAIL"} ${route.padEnd(16)} HTTP ${res.status}  ${shape.slice(0, 78)}`);
    }
    console.log();
  }

  // Leave nothing behind that could be signed into later. Best-effort: a
  // failed cleanup should not mask a passing run, but it should be visible.
  await pb
    .collection("users")
    .delete(user.id)
    .then(() => console.log("Throwaway account deleted."))
    .catch((e) => console.log(`Could not delete the throwaway account: ${(e as Error).message}`));

  if (failures > 0) {
    throw new Error(`${failures} check(s) failed`);
  }
  console.log("Every host issued a cookie and accepted it back.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("VERIFY FAILED:", (err as Error)?.message ?? err);
    process.exit(1);
  });
