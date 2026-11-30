import assert from "node:assert/strict";
import test from "node:test";

import { isValidSourceRange } from "../../../src/source/ranges";
import {
  createSourceDocument,
  TextSourceDocument,
} from "../../../src/source/source-document";
import {
  detectDominantLineEnding,
  renderLineEnding,
} from "../../../src/source/line-endings";

test("slices use UTF-16 offsets and line metadata stays in that model", () => {
  const source = "a🎵b\ncd";
  const document = createSourceDocument(source);

  assert.equal(document.utf16Length, 7);
  assert.equal(document.slice(1, 3), "🎵");
  assert.equal(document.lineStartUtf16(0), 0);
  assert.equal(document.lineEndUtf16(0), 4);
  assert.equal(document.lineStartUtf16(1), 5);
  assert.equal(document.lineEndUtf16(1), 7);
  assert.equal(document.lineEndingForRow(0), "\n");
  assert.equal(document.lineEndingForRow(1), "\n");
  assert.equal(document.dominantLineEnding(), "\n");
});

test("CRLF and mixed line endings are detected per row", () => {
  const mixed = new TextSourceDocument("a\r\nb\nc");

  assert.equal(mixed.utf16Length, 6);
  assert.equal(mixed.lineStartUtf16(1), 3);
  assert.equal(mixed.lineEndUtf16(1), 4);
  assert.equal(mixed.lineEndingForRow(0), "\r\n");
  assert.equal(mixed.lineEndingForRow(1), "\n");
  assert.equal(mixed.dominantLineEnding(), "\n");

  const crlf = new TextSourceDocument("a\r\nb\r\n");

  assert.equal(detectDominantLineEnding(crlf.text), "\r\n");
  assert.equal(crlf.dominantLineEnding(), "\r\n");
  assert.equal(renderLineEnding("auto", crlf.dominantLineEnding()), "\r\n");
  assert.equal(renderLineEnding("lf", crlf.dominantLineEnding()), "\n");
  assert.equal(renderLineEnding("crlf", "\n"), "\r\n");
});

test("source ranges are validated against UTF-16 length", () => {
  const length = "a🎵b".length;

  assert.equal(isValidSourceRange({ startUtf16: 0, endUtf16: length }, length), true);
  assert.equal(isValidSourceRange({ startUtf16: 1, endUtf16: 3 }, length), true);
  assert.equal(isValidSourceRange({ startUtf16: 3, endUtf16: 1 }, length), false);
  assert.equal(isValidSourceRange({ startUtf16: -1, endUtf16: 1 }, length), false);
  assert.equal(isValidSourceRange({ startUtf16: 0, endUtf16: length + 1 }, length), false);
  assert.equal(isValidSourceRange({ startUtf16: Number.NaN, endUtf16: 1 }, length), false);
});

test("invalid slices and rows fail explicitly", () => {
  const document = createSourceDocument("abc");

  assert.throws(() => document.slice(-1, 2), RangeError);
  assert.throws(() => document.slice(2, 1), RangeError);
  assert.throws(() => document.lineStartUtf16(1), RangeError);
});
