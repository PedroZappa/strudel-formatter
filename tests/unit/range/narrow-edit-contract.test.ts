import assert from "node:assert/strict";
import test from "node:test";

import type { SourceRange } from "../../../src/api/types";
import { offsetToPosition, positionToOffset } from "../../../lsp/format-adapter";
import { createFormatter } from "../../../src/index";
import { createCstView } from "../../../src/parser/cst-view";
import { parseStrudel } from "../../../src/parser/strudel-parser";
import { smallestSafeEnclosingRegion, type SafeRegion } from "../../../src/range/boundaries";
import { createSourceDocument } from "../../../src/source/source-document";
import { analyzeSyntaxErrors } from "../../../src/syntax/error-regions";
import { collectProtectedRegions, protectedRangeMap } from "../../../src/syntax/protected-ranges";

/** Mirrors the region selection performed by `formatRange`. */
function safeRegion(source: string, range: SourceRange): SafeRegion | undefined {
  const document = createSourceDocument(source);
  const cst = createCstView(parseStrudel(source), document);
  const analysis = analyzeSyntaxErrors(cst);
  const protectedRanges = protectedRangeMap([
    ...analysis.regions,
    ...collectProtectedRegions(cst),
  ]);
  return smallestSafeEnclosingRegion(cst, document, range, protectedRanges);
}

function splitsSurrogatePair(source: string, offset: number): boolean {
  if (offset <= 0 || offset >= source.length) return false;
  const before = source.charCodeAt(offset - 1);
  const at = source.charCodeAt(offset);
  return before >= 0xd800 && before <= 0xdbff && at >= 0xdc00 && at <= 0xdfff;
}

/** Derivation documented in docs/API.md#narrow-edit-contract-for-range-formatting. */
function minimalChangedSpan(source: string, formatted: string): SourceRange {
  let prefix = 0;
  while (
    prefix < source.length &&
    prefix < formatted.length &&
    source.charCodeAt(prefix) === formatted.charCodeAt(prefix)
  ) {
    prefix += 1;
  }
  let suffix = 0;
  while (
    suffix < source.length - prefix &&
    suffix < formatted.length - prefix &&
    source.charCodeAt(source.length - 1 - suffix) ===
      formatted.charCodeAt(formatted.length - 1 - suffix)
  ) {
    suffix += 1;
  }
  let start = prefix;
  let end = source.length - suffix;
  while (splitsSurrogatePair(source, start)) start -= 1;
  while (splitsSurrogatePair(source, end)) end += 1;
  return { startUtf16: start, endUtf16: end };
}

function applyNarrowEdit(source: string, formatted: string, span: SourceRange): string {
  const suffix = source.length - span.endUtf16;
  return (
    source.slice(0, span.startUtf16) +
    formatted.slice(span.startUtf16, formatted.length - suffix) +
    source.slice(span.endUtf16)
  );
}

test("SafeRegion result shape is pinned for exact, expanded, and unsafe ranges", () => {
  const source = "gain(0.7)";
  const start = source.indexOf("0.7");

  const exact = safeRegion(source, { startUtf16: start, endUtf16: start + 3 });
  assert.ok(exact);
  assert.deepEqual(Object.keys(exact).sort(), ["endUtf16", "expanded", "node", "startUtf16"]);
  assert.equal(exact.startUtf16, start);
  assert.equal(exact.endUtf16, start + 3);
  assert.equal(exact.expanded, false);
  assert.equal(exact.node.kind, "number");
  assert.equal(exact.node.span.startUtf16, exact.startUtf16);
  assert.equal(exact.node.span.endUtf16, exact.endUtf16);

  const expanded = safeRegion(source, { startUtf16: start, endUtf16: start + 4 });
  assert.ok(expanded);
  assert.equal(expanded.startUtf16, start - 1);
  assert.equal(expanded.endUtf16, source.length);
  assert.equal(expanded.expanded, true);
  assert.equal(expanded.node.kind, "arguments");

  const unsafe = safeRegion('gain("abc")', { startUtf16: 5, endUtf16: 7 });
  assert.equal(unsafe, undefined);
});

test("formatRange changes only the selected safe region across Unicode and CRLF", () => {
  const source =
    'const x = 😀;\r\nconst y = note( 1 ).gain( 0.7 ).sound( "sawtooth" ).lpf( 1200 )\r\nconst z = "é"';
  const formatter = createFormatter();
  const start = source.indexOf("note");
  const range = { startUtf16: start + 1, endUtf16: start + 6 };

  const region = safeRegion(source, range);
  assert.ok(region);
  assert.equal(region.startUtf16, start);
  assert.equal(region.endUtf16, start + 9);
  assert.equal(region.expanded, true);
  assert.equal(region.node.kind, "call_expression");

  const result = formatter.formatRange(source, range);
  assert.equal(result.changed, true);
  assert.equal(result.formatted.startsWith(source.slice(0, region.startUtf16)), true);
  assert.equal(result.formatted.endsWith(source.slice(region.endUtf16)), true);

  const span = minimalChangedSpan(source, result.formatted);
  assert.ok(span.startUtf16 >= region.startUtf16);
  assert.ok(span.endUtf16 <= region.endUtf16);
  assert.equal(splitsSurrogatePair(source, span.startUtf16), false);
  assert.equal(splitsSurrogatePair(source, span.endUtf16), false);
  assert.equal(applyNarrowEdit(source, result.formatted, span), result.formatted);
  assert.equal(
    positionToOffset(source, offsetToPosition(source, span.startUtf16)),
    span.startUtf16,
  );
  assert.equal(positionToOffset(source, offsetToPosition(source, span.endUtf16)), span.endUtf16);
});

test("unsafe range yields a zero-width narrow edit that keeps the source unchanged", () => {
  const source = 'const x = gain("abc")';
  const formatter = createFormatter();
  const start = source.indexOf('"ab');
  const result = formatter.formatRange(source, { startUtf16: start, endUtf16: start + 2 });

  assert.equal(result.changed, false);
  assert.equal(result.formatted, source);
  assert.deepEqual(result.diagnostics.map((diagnostic) => diagnostic.code), ["RANGE_NOT_SAFE"]);
  const span = minimalChangedSpan(source, result.formatted);
  assert.deepEqual(span, { startUtf16: source.length, endUtf16: source.length });
  assert.equal(applyNarrowEdit(source, result.formatted, span), source);
});
