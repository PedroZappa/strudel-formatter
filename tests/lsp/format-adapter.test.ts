import assert from "node:assert/strict";
import test from "node:test";

import {
  fullDocumentEdit,
  offsetToPosition,
  positionToOffset,
  rangeToSourceRange,
} from "../../lsp/format-adapter";
import { createFormatter } from "../../src/index";

test("offset and position conversion round-trips across Unicode and line endings", () => {
  const sources = [
    "const x = 1\nconst y = 2",
    "const x = 1\r\nconst y = 2\r\n",
    "const x = 😀; note( 1 )\nconst y = é",
  ];

  for (const source of sources) {
    for (let offset = 0; offset <= source.length; offset += 1) {
      // Skip offsets between the halves of a surrogate pair.
      const lowSurrogate =
        offset > 0 &&
        offset < source.length &&
        source.charCodeAt(offset - 1) >= 0xd800 &&
        source.charCodeAt(offset - 1) <= 0xdbff &&
        source.charCodeAt(offset) >= 0xdc00 &&
        source.charCodeAt(offset) <= 0xdfff;
      if (lowSurrogate) continue;

      assert.equal(
        positionToOffset(source, offsetToPosition(source, offset)),
        offset,
        `round-trip failed for ${JSON.stringify(source)} at ${offset}`,
      );
    }
  }
});

test("LSP ranges convert to formatter UTF-16 ranges without changing outside source", () => {
  const formatter = createFormatter();
  const source = "const x = [1,2,3]\nconst y = 4";
  const start = source.indexOf("[1,2,3]");
  const end = start + "[1,2,3]".length;
  const range = {
    start: offsetToPosition(source, start),
    end: offsetToPosition(source, end),
  };
  const converted = rangeToSourceRange(source, range);

  assert.deepEqual(converted, { startUtf16: start, endUtf16: end });
  assert.equal(source.slice(converted.startUtf16, converted.endUtf16), "[1,2,3]");

  const result = formatter.formatRange(source, converted);
  assert.equal(result.formatted.slice(0, start), source.slice(0, start));
  assert.equal(result.formatted.endsWith("\nconst y = 4"), true);
});

test("full-document edits carry formatter output for empty and invalid documents", () => {
  const formatter = createFormatter();

  const empty = formatter.format("");
  assert.deepEqual(fullDocumentEdit("", empty), {
    range: {
      start: { line: 0, character: 0 },
      end: { line: 0, character: 0 },
    },
    newText: "",
  });

  const invalid = formatter.format('const bad = note("c3"');
  const edit = fullDocumentEdit('const bad = note("c3"', invalid);
  assert.equal(edit.newText, invalid.formatted);
  assert.deepEqual(edit.range.end, offsetToPosition('const bad = note("c3"', 21));
});

test("configuration reaches the edit produced by the adapter", () => {
  const formatter = createFormatter({ printWidth: 40 });
  const source =
    'const x = note("c3").gain(0.7).sound("sawtooth").lpf(1200)';
  const result = formatter.format(source);
  const edit = fullDocumentEdit(source, result);

  assert.match(edit.newText, /const x = note\("c3"\)\n  \.gain/);
  assert.equal(edit.newText, result.formatted);
});

test("Unicode characters before a range do not shift the converted offsets", () => {
  const formatter = createFormatter();
  const source = 'const x = 😀; note( 1 );\nconst y = "é"';
  const start = source.indexOf("note");
  const end = source.indexOf(";", start);
  const converted = rangeToSourceRange(source, {
    start: offsetToPosition(source, start),
    end: offsetToPosition(source, end),
  });

  assert.deepEqual(converted, { startUtf16: start, endUtf16: end });
  assert.equal(formatter.formatRange(source, converted).formatted.startsWith("const x = 😀;"), true);
});
