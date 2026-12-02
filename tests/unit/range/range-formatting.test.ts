import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

test("range formatting formats only the safe enclosing region", () => {
  const source = "const x = {\n  a: note(\"c3 e3 g3\").sound(\"sawtooth\").gain(0.7).lpf(1200).room(0.3).delay(0.25).compress(0.8).pan(-0.5).clip(0.5)\n}";
  const formatter = createFormatter();
  const start = source.indexOf("note");
  const end = source.indexOf("\n}", start);
  const result = formatter.formatRange(source, { startUtf16: start, endUtf16: end });

  assert.equal(result.changed, true);
  assert.match(result.formatted, /  a: note\("c3 e3 g3"\)\n    \.sound/);
  assert.match(result.formatted, /^const x = \{/);
  assert.match(result.formatted, /\}$/);
});

test("range formatting is idempotent", () => {
  const source = "const x = {\n  a: note(\"c3 e3 g3\").sound(\"sawtooth\").gain(0.7).lpf(1200).room(0.3).delay(0.25).compress(0.8).pan(-0.5).clip(0.5)\n}";
  const formatter = createFormatter();
  const start = source.indexOf("note");
  const end = source.indexOf("\n}", start);
  const first = formatter.formatRange(source, { startUtf16: start, endUtf16: end }).formatted;
  const secondStart = first.indexOf("note");
  const secondEnd = first.indexOf("\n}", secondStart);
  const second = formatter.formatRange(first, { startUtf16: secondStart, endUtf16: secondEnd }).formatted;
  assert.equal(second, first);
});

test("unsafe ranges return RANGE_NOT_SAFE without changing source", () => {
  const source = 'const x = { a: gain("abc") }';
  const formatter = createFormatter();
  const start = source.indexOf('"ab');
  const result = formatter.formatRange(source, {
    startUtf16: start,
    endUtf16: start + 2,
  });

  assert.equal(result.changed, false);
  assert.equal(result.formatted, source);
  assert.deepEqual(
    result.diagnostics.map((diagnostic) => diagnostic.code),
    ["RANGE_NOT_SAFE"],
  );
});

test("whole-document ranges use full-document formatting", () => {
  const source = "note(\"c3\").gain( 0.7 )";
  const formatter = createFormatter();
  const result = formatter.formatRange(source, {
    startUtf16: 0,
    endUtf16: source.length,
  });

  assert.equal(result.formatted, formatter.format(source).formatted);
});

test("range formatting accounts for the node's column when wrapping", () => {
  const source =
    "const longName = note(\"c3\").gain(0.7).sound(\"sawtooth\").lpf(1200).room(0.3).delay(0.25)";
  const formatter = createFormatter({ printWidth: 80 });
  const start = source.indexOf("note");
  const result = formatter.formatRange(source, {
    startUtf16: start,
    endUtf16: source.length,
  });

  assert.equal(
    result.formatted,
    [
      "const longName = note(\"c3\")",
      "  .gain(0.7)",
      "  .sound(\"sawtooth\")",
      "  .lpf(1200)",
      "  .room(0.3)",
      "  .delay(0.25)",
    ].join("\n"),
  );
  assert.equal(result.changed, true);

  const again = formatter.formatRange(result.formatted, {
    startUtf16: result.formatted.indexOf("note"),
    endUtf16: result.formatted.length,
  });
  assert.equal(again.formatted, result.formatted);
});

test("range formatting keeps the containing line's indentation on continuations", () => {
  const source =
    "const x = {\n  a: note(\"c3\").gain(0.7).sound(\"sawtooth\").lpf(1200)\n}";
  const formatter = createFormatter({ printWidth: 40 });
  const start = source.indexOf("note");
  const end = source.indexOf("\n}", start);
  const result = formatter.formatRange(source, {
    startUtf16: start,
    endUtf16: end,
  });

  assert.equal(
    result.formatted,
    [
      "const x = {",
      "  a: note(\"c3\")",
      "    .gain(0.7)",
      "    .sound(\"sawtooth\")",
      "    .lpf(1200)",
      "}",
    ].join("\n"),
  );
});