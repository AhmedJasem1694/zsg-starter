/**
 * No product name written into copy.
 *
 * The name was in about four hundred strings. Every one was correct while
 * there was one brand and wrong the moment there were two: the business host
 * served the Vidimus wordmark above "Sign in to Zane", and its homepage made
 * its whole argument under the other brand's name.
 *
 * Copy interpolates `BRAND` from `lib/brandCopy.ts` instead. This fails when a
 * literal comes back, which it will, because writing the product's name in a
 * sentence is the natural thing to do.
 *
 * ── What this does not check ──────────────────────────────────────────────
 *
 * Comments. A comment that says the dispatcher resolves to ZaneLogo is
 * documentation, and rewriting it would make the file state the opposite of
 * what is true. The parser is used precisely so that comments, identifiers and
 * prose can be told apart: an early version of this sweep used a hand-rolled
 * scanner, which treated the apostrophe in "the solicitor's review" as a
 * string delimiter and mangled three files.
 */

import fs from "fs";
import path from "path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "../..");

/** The word, as a word. "ZaneLogo" and "zanelegal.ai" are not matches. */
const NAME = /\bZane\b/;

/**
 * Files allowed to name the legal brand, and why each one is.
 *
 * The first two are the legal brand's own homepage and the claims manifest
 * behind it. That page is only ever served to the legal brand, because `/`
 * dispatches on brand and the business brand gets Landing.tsx, so its copy is
 * not shared and has nothing to interpolate.
 *
 * claims.ts is the register itself. It is build-time only: `referencedClaims()`
 * resolves ids and throws on an unknown one, and none of its prose is
 * rendered. It describes the product to whoever is writing copy, which is a
 * document about the product rather than a surface of it.
 */
const ALLOWED = new Map([
  ["content/homepageLegal.ts", "the legal homepage's own copy and claims manifest"],
  ["pages/LegalLanding.tsx", "the legal homepage, never served to the business brand"],
  ["content/claims.ts", "the claims register, build-time only and never rendered"],
]);

interface Hit {
  file: string;
  line: number;
  text: string;
}

/** Every string literal and JSX text node, with the name in it. */
function leaks(file: string): Hit[] {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: Hit[] = [];
  const rel = path.relative(SRC, file);

  const record = (node: ts.Node, value: string) => {
    if (!NAME.test(value)) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    found.push({ file: rel, line: line + 1, text: value.trim().slice(0, 80) });
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      record(node, node.getFullText());
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!ts.isImportDeclaration(node.parent) && !ts.isExportDeclaration(node.parent)) {
        record(node, node.text);
      }
      return;
    }
    if (ts.isTemplateExpression(node)) {
      for (const part of [node.head, ...node.templateSpans.map((s) => s.literal)]) {
        record(part, part.text);
      }
    }
    ts.forEachChild(node, visit);
  };

  ts.forEachChild(sf, visit);
  return found;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "__tests__") walk(full, out);
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("brand copy", () => {
  it("names no brand in a string or in JSX text", () => {
    const hits = walk(SRC)
      .flatMap(leaks)
      .filter((h) => !ALLOWED.has(h.file));
    expect(
      hits.map((h) => `${h.file}:${h.line}  ${h.text}`),
      "interpolate BRAND from lib/brandCopy instead of writing the name",
    ).toEqual([]);
  });

  it("still needs every exception it lists", () => {
    // An allowance for a file that no longer names the brand is stale, and a
    // stale allowance is cover for the next real leak in the same file.
    for (const [rel, why] of ALLOWED) {
      const full = path.join(SRC, rel);
      expect(fs.existsSync(full), `${rel} is allowed (${why}) but does not exist`).toBe(true);
      expect(leaks(full).length, `${rel} no longer names the brand; drop its allowance`).toBeGreaterThan(0);
    }
  });

  it("resolves the name and the address from the brand", async () => {
    const { BRAND, SUPPORT_EMAIL, BRAND_POSSESSIVE } = await import("../../lib/brandCopy");
    // No window in this environment, so brand() falls back to the legal brand.
    expect(BRAND).toBe("Zane");
    expect(BRAND_POSSESSIVE).toBe("Zane's");
    expect(SUPPORT_EMAIL).toMatch(/@/);
  });
});
