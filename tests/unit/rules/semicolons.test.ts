import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";
import { createCstView } from "../../../src/parser/cst-view";
import { parseStrudel } from "../../../src/parser/strudel-parser";
import { createSourceDocument } from "../../../src/source/source-document";

test("semi:false keeps a separator before a statement starting with [", () => {
  const formatter = createFormatter();
  const result = formatter.format("const x=1;[1].forEach(f)");

  assert.equal(result.formatted, "const x = 1;\n[1].forEach(f)");
  assert.deepEqual(result.diagnostics, []);

  const view = createCstView(
    parseStrudel(result.formatted),
    createSourceDocument(result.formatted),
  );
  assert.deepEqual(
    view.root
      .children()
      .filter((child) => child.named)
      .map((child) => child.kind),
    ["variable_declaration", "expression_statement"],
  );
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("semi:false keeps a separator across a trailing comment", () => {
  const formatter = createFormatter();
  const source = "const x=1; // c\n[1].forEach(f)";
  const result = formatter.format(source);

  assert.equal(result.formatted, "const x = 1; // c\n[1].forEach(f)");
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("semi:false keeps a separator across blank lines", () => {
  const formatter = createFormatter();
  const result = formatter.format("const x=1;\n\n\n[1].forEach(f)");

  assert.equal(result.formatted, "const x = 1;\n\n[1].forEach(f)");
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("semi:false protects statements inside blocks", () => {
  const formatter = createFormatter();
  const source = "const f = () => {\n  const a=1;[a].forEach(g)\n}";
  const result = formatter.format(source);

  assert.equal(
    result.formatted,
    "const f = () => {\n  const a = 1;\n  [a].forEach(g)\n}",
  );
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("no separator is added before an initial hazardous statement", () => {
  const formatter = createFormatter();
  const result = formatter.format("[1].forEach(f)");

  assert.equal(result.formatted, "[1].forEach(f)");
  assert.equal(result.changed, false);
});

test("safe statements keep the existing no-semicolon layout", () => {
  const formatter = createFormatter();
  const result = formatter.format("const x=1;foo()");

  assert.equal(result.formatted, "const x = 1\nfoo()");
});

test("semi:true uses ordinary semicolons instead of a protective one", () => {
  const formatter = createFormatter({ semi: true });
  const result = formatter.format("const x=1;[1].forEach(f)");

  assert.equal(result.formatted, "const x = 1;\n[1].forEach(f);");
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});
