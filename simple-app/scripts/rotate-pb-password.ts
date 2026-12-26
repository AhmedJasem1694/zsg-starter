/**
 * Rotates the PocketBase superuser password.
 *
 *   railway run --service zsg-starter -- \
 *     npx tsx scripts/rotate-pb-password.ts --out /path/to/newpw
 *   railway variable set --stdin POCKETBASE_ADMIN_PASSWORD < /path/to/newpw
 *   shred -u /path/to/newpw   # or rm
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 *
 * The PocketBase superuser pair authenticates the client behind every database
 * operation, and with no API rules in this project (see Tenancy in CLAUDE.md)
 * it is equivalent to full access to every row. When it leaks it has to be
 * changed in PocketBase first and in the deployment second: editing the
 * Railway variable alone leaves the old password working, which is the failure
 * that makes a leak look fixed when it is not.
 *
 * ── What it never does ─────────────────────────────────────────────────────
 *
 * It never prints a password, old or new, and it never takes one as an
 * argument, where it would land in a shell history and a process list. The old
 * one comes from the environment, which `railway run` injects into the child
 * process only. The new one is generated here and written to a file the caller
 * names, mode 600, for the caller to pipe into `railway variable set --stdin`
 * and then delete.
 *
 * ── The window ─────────────────────────────────────────────────────────────
 *
 * Changing the password invalidates the running app's auth token, so there are
 * a few seconds between this script finishing and the redeploy triggered by
 * setting the variable in which database calls fail. That is unavoidable in
 * this direction and is the correct direction: the alternative leaves a known
 * leaked credential live for longer.
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";

const BASE = (process.env.POCKETBASE_URL ?? "").replace(/\/+$/, "");
const EMAIL = process.env.POCKETBASE_ADMIN_EMAIL ?? "";
const CURRENT = process.env.POCKETBASE_ADMIN_PASSWORD ?? "";

/**
 * 48 bytes, base64url. Long enough that the generator is not the weak link,
 * and in an alphabet that survives a shell, a .env file and a web form without
 * quoting or escaping.
 */
function generate(): string {
  return crypto.randomBytes(48).toString("base64url");
}

function outPath(argv: string[]): string {
  const i = argv.indexOf("--out");
  const p = i >= 0 ? argv[i + 1] : undefined;
  if (!p) throw new Error("Usage: rotate-pb-password.ts --out <file>");
  return path.resolve(p);
}

async function api<T = unknown>(
  method: string,
  endpoint: string,
  body?: unknown,
  token?: string,
): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(BASE + endpoint, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

const authWith = (password: string) =>
  api<{ token: string; record: { id: string } }>(
    "POST",
    "/api/collections/_superusers/auth-with-password",
    { identity: EMAIL, password },
  );

async function main() {
  const out = outPath(process.argv.slice(2));

  for (const [name, value] of [
    ["POCKETBASE_URL", BASE],
    ["POCKETBASE_ADMIN_EMAIL", EMAIL],
    ["POCKETBASE_ADMIN_PASSWORD", CURRENT],
  ] as const) {
    if (!value) throw new Error(`${name} is not set. Run this through \`railway run\`.`);
  }

  // Prove the current credential works before changing anything, so a failure
  // here is "wrong environment" rather than "half-rotated".
  const before = await authWith(CURRENT);
  if (!before.ok) {
    throw new Error(
      `Current credential was refused (HTTP ${before.status}). Nothing changed. ` +
        `Either it has already been rotated, or this is pointed at the wrong instance.`,
    );
  }
  const superuserId = before.data.record.id;
  console.log(`Authenticated as the superuser (${EMAIL}). Record ${superuserId}.`);

  const next = generate();

  const patch = await api(
    "PATCH",
    `/api/collections/_superusers/records/${superuserId}`,
    { password: next, passwordConfirm: next, oldPassword: CURRENT },
    before.data.token,
  );
  if (!patch.ok) {
    throw new Error(
      `PocketBase refused the change (HTTP ${patch.status}): ` +
        `${JSON.stringify(patch.data).slice(0, 300)}. Nothing changed.`,
    );
  }
  console.log("PocketBase accepted the new password.");

  // The two checks that make this a rotation rather than a hope.
  const withNew = await authWith(next);
  if (!withNew.ok) {
    throw new Error(
      `The new password does not authenticate (HTTP ${withNew.status}). ` +
        `The old one may still be live. Investigate before setting the variable.`,
    );
  }
  console.log("New password authenticates.");

  const withOld = await authWith(CURRENT);
  if (withOld.ok) {
    throw new Error(
      "The OLD password still authenticates. The rotation did not take. " +
        "Do not treat this credential as rotated.",
    );
  }
  console.log(`Old password is refused (HTTP ${withOld.status}).`);

  // 600 before anything is written to it, not after.
  fs.writeFileSync(out, next, { mode: 0o600 });
  fs.chmodSync(out, 0o600);
  console.log(`\nNew password written to ${out} (mode 600).`);
  console.log("Next, and promptly, because the deployment is now holding a stale credential:");
  console.log(`  railway variable set --stdin POCKETBASE_ADMIN_PASSWORD < ${out}`);
  console.log(`  rm -P ${out}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("ROTATION FAILED:", (err as Error)?.message ?? err);
    process.exit(1);
  });
