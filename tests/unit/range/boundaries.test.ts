import assert from "node:assert/strict";
import test from "node:test";

import { createCstView } from "../../../src/parser/cst-view";
import { parseStrudel } from "../../../src/parser/strudel-parser";
import { collectProtectedRegions, protectedRangeMap } from "../../../src/syntax/protected-ranges";
import { smallestSafeEnclosingRegion } from "../../../src/range/boundaries";
import { createSourceDocument } from "../../../src/source/source-document";

function setup(source: string) {
  const document = createSourceDocument(source);
  const cst = createCstView(parseStrudel(source), document);
  const protectedRanges = protectedRangeMap(collectProtectedRegions(cst));
  return { document, cst, protectedRanges };
}

test("selects the smallest containing node for an exact token range", () => {
  const { document, cst, protectedRanges } = setup("gain(0.7)");
  const start = document.text.indexOf("0.7");
  const region = smallestSafeEnclosingRegion(
    cst,
    document,
    { startUtf16: start, endUtf16: start + 3 },
    protectedRanges,
  );

  assert.ok(region);
  assert.equal(region.node.kind, "number");
  assert.equal(region.expanded, false);
});

test("expands partial ranges to the containing expression", () => {
  const { document, cst, protectedRanges } = setup("gain(0.7)");
  const start = document.text.indexOf("0.7)");
  const region = smallestSafeEnclosingRegion(
    cst,
    document,
    { startUtf16: start, endUtf16: start + 4 },
    protectedRanges,
  );

  assert.ok(region);
  assert.equal(region.node.kind, "arguments");
  assert.equal(region.expanded, true);
});

test("rejects ranges that partially intersect protected strings", () => {
  const { document, cst, protectedRanges } = setup('gain("abc")');
  const start = document.text.indexOf('"ab');
  const region = smallestSafeEnclosingRegion(
    cst,
    document,
    { startUtf16: start, endUtf16: start + 2 },
    protectedRanges,
  );

  assert.equal(region, undefined);
});

test("rejects protected nodes themselves", () => {
  const { document, cst, protectedRanges } = setup('gain("abc")');
  const start = document.text.indexOf('"abc"');
  const region = smallestSafeEnclosingRegion(
    cst,
    document,
    { startUtf16: start, endUtf16: start + 5 },
    protectedRanges,
  );

  assert.equal(region, undefined);
});

test("allows a range that fully contains a protected string", () => {
  const { document, cst, protectedRanges } = setup('x(gain("abc"))');
  const start = 2;
  const end = 12;
  const region = smallestSafeEnclosingRegion(
    cst,
    document,
    { startUtf16: start, endUtf16: end },
    protectedRanges,
  );

  assert.ok(region);
  assert.equal(region.node.kind, "call_expression");
  assert.equal(region.node.text, 'gain("abc")');
});

test("rejects invalid ranges", () => {
  const { document, cst, protectedRanges } = setup("gain(0.7)");
  assert.equal(
    smallestSafeEnclosingRegion(cst, document, { startUtf16: 2, endUtf16: 1 }, protectedRanges),
    undefined,
  );
  assert.equal(
    smallestSafeEnclosingRegion(cst, document, { startUtf16: 0, endUtf16: document.utf16Length + 1 }, protectedRanges),
    undefined,
  );
});

test("rejects ranges touching syntax errors", () => {
  const { document, cst, protectedRanges } = setup("gain(");
  const region = smallestSafeEnclosingRegion(
    cst,
    document,
    { startUtf16: 0, endUtf16: document.utf16Length },
    protectedRanges,
  );

  assert.equal(region, undefined);
});