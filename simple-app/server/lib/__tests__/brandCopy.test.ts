/**
 * No product name written into anything a customer reads.
 *
 * The client has the same guard in `client/src/content/__tests__`. This is the
 * server half, and it has one distinction the client half does not need: a log
 * line and a sentence in an email are both string literals, and only one of
 * them is a brand surface.
 *
 * Console output keeps the name. It is read by whoever runs the service, who
 * is looking at one deployment and wants a prefix they can grep for. Nothing a
 * customer sees may name a brand it was not served by.
 *
 * What this caught when it was written: the escalation email, the review
 * result email and its HTML, the first-draft document footer, the clarification
 * reply, four of the model's own system prompts, and a decision position
 * written into the database and then shown back.
 */

import fs from "fs";
import path from "path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOTS = [
  path.resolve(import.meta.dirname, "../.."),
  path.resolve(import.meta.dirname, "../../../shared"),
];

/**
 * The word, as a word, in either of the two forms copy actually uses: the
 * name and the wordmark. `TEACH_ZANE` and `zane_recommendation` are not
 * matches, because an underscore is a word character and so leaves no
 * boundary; those are database field names and route segments, not copy.
 *
 * The all-caps half was added after a sweep found "ZANE/US" used as a speaker
 * marker in the negotiation transcript handed to the model. Case-sensitive on
 * `Zane` alone had walked straight past it.
 */
const NAME = /\b(?:Zane|ZANE)\b/;

/** Log prefixes. `[Zane] …` is grep bait for an operator, not copy. */
const LOG_PREFIX = /^\s*\[Zane\]/;

const ALLOWED = new Map([
  ["shared/brand.ts", "the brand table itself"],
]);

interface Hit {
  file: string;
  line: number;
  text: string;
}

/** True when this literal is an argument to console.log/warn/error/info. */
function insideConsoleCall(node: ts.Node): boolean {
  for (let n: ts.Node | undefined = node; n; n = n.parent) {
    if (ts.isCallExpression(n)) {
      const target = n.expression.getText();
      if (/^console\./.test(target)) return true;
    }
    if (ts.isFunctionLike(n)) return false;
  }
  return false;
}

function leaks(file: string, root: string): Hit[] {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const found: Hit[] = [];
  const rel = path.relative(path.dirname(root), file);

  const record = (node: ts.Node, value: string) => {
    if (!NAME.test(value)) return;
    if (LOG_PREFIX.test(value)) return;
    if (insideConsoleCall(node)) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    found.push({ file: rel, line: line + 1, text: value.trim().slice(0, 90) });
  };

  const visit = (node: ts.Node) => {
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
      if (entry.name !== "__tests__" && entry.name !== "node_modules") walk(full, out);
    } else if (entry.name.endsWith(".ts")) {
      out.push(full);
    }
  }
  return out;
}

describe("server brand copy", () => {
  it("names no brand in anything a customer reads", () => {
    const hits = ROOTS.flatMap((root) =>
      walk(root)
        .flatMap((f) => leaks(f, root))
        .filter((h) => !ALLOWED.has(h.file)),
    );
    expect(
      hits.map((h) => `${h.file}:${h.line}  ${h.text}`),
      "resolve the brand from the request host, or from the company's package when there is no request",
    ).toEqual([]);
  });

  it("still lets operators keep their log prefix", () => {
    // Guards the guard. If the exemption stopped matching, the test above
    // would pass only because nothing matched at all.
    const sf = ts.createSourceFile(
      "x.ts",
      'console.error(`[Zane] EMAIL NOT SENT to ${to}`); const shown = "Reviewed by Zane";',
      ts.ScriptTarget.Latest,
      true,
    );
    const found: string[] = [];
    const visit = (n: ts.Node) => {
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
        const parts = ts.isTemplateExpression(n)
          ? [n.head, ...n.templateSpans.map((s) => s.literal)]
          : [n];
        for (const p of parts) {
          const v = (p as ts.LiteralLikeNode).text;
          if (NAME.test(v) && !LOG_PREFIX.test(v) && !insideConsoleCall(p)) found.push(v);
        }
      }
      ts.forEachChild(n, visit);
    };
    ts.forEachChild(sf, visit);
    expect(found).toEqual(["Reviewed by Zane"]);
  });
});
