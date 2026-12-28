import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { createCstView } from "../../../src/parser/cst-view";
import { PARSER_VERSION, parseStrudel } from "../../../src/parser/strudel-parser";
import { createSourceDocument } from "../../../src/source/source-document";

// Tripwire for the documented `throw`/`yield` parser gap in
// docs/KNOWN_LIMITATIONS.md. Bumping the parser pin must fail this test until
// the gap is re-checked and the limitation is updated or removed.
const DOCUMENTED_PARSER_PIN = "3.0.1";

function nodeTypes(): readonly { readonly type: string }[] {
  const manifestPath = require.resolve("tree-sitter-strudel/package.json");
  const typesPath = path.join(path.dirname(manifestPath), "src", "node-types.json");
  return JSON.parse(fs.readFileSync(typesPath, "utf8")) as { readonly type: string }[];
}

function namedRootChildren(source: string) {
  const document = createSourceDocument(source);
  const cst = createCstView(parseStrudel(source), document);
  return cst.root.namedChildren();
}

test("parser pin and throw/yield gap stay aligned with KNOWN_LIMITATIONS.md", () => {
  assert.equal(
    PARSER_VERSION,
    DOCUMENTED_PARSER_PIN,
    "Parser pin changed: re-check the throw/yield gap in docs/KNOWN_LIMITATIONS.md before updating DOCUMENTED_PARSER_PIN",
  );

  const gapKinds = nodeTypes()
    .map((node) => node.type)
    .filter((kind) => /throw|yield/i.test(kind));
  assert.deepEqual(
    gapKinds,
    [],
    "Parser now defines throw/yield node kinds: re-check docs/KNOWN_LIMITATIONS.md and src/rules/statements.ts",
  );

  const throwStatements = namedRootChildren('throw new Error("x")');
  assert.deepEqual(
    throwStatements.map((statement) => [statement.kind, statement.text]),
    [
      ["expression_statement", "throw"],
      ["expression_statement", 'new Error("x")'],
    ],
  );
  assert.equal(throwStatements[0]?.namedChildren()[0]?.kind, "identifier");

  const yieldStatements = namedRootChildren("yield [1].forEach(f)");
  assert.equal(yieldStatements.length, 1);
  assert.equal(yieldStatements[0]?.kind, "expression_statement");
  assert.equal(yieldStatements[0]?.namedChildren()[0]?.kind, "call_expression");
  assert.equal(
    yieldStatements[0]?.namedChildren()[0]?.namedChildren()[0]?.kind,
    "member_expression",
  );
});
