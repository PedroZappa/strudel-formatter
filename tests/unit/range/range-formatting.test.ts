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