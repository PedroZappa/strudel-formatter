import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

const LONG_CHAIN =
  'note("c3 e3 g3").sound("sawtooth").gain(0.7).lpf(1200).room(0.3).delay(0.25).compress(0.8).pan(-0.5).clip(0.5)';

const LONG_BROKEN =
  "note(\"c3 e3 g3\")\n  .sound(\"sawtooth\")\n  .gain(0.7)\n  .lpf(1200)\n  .room(0.3)\n  .delay(0.25)\n  .compress(0.8)\n  .pan(-0.5)\n  .clip(0.5)";

test("short chains stay compact under every style", () => {
  const source = 'note("c3").sound("sawtooth").gain(0.7)';
  for (const chainStyle of ["leading-dot", "compact", "preserve"] as const) {
    const formatted = createFormatter({ chainStyle }).format(source).formatted;
    assert.equal(formatted, source);
    assert.equal(createFormatter({ chainStyle }).format(formatted).formatted, formatted);
  }
});

test("long chains break consistently with a leading dot and one indent level", () => {
  const formatted = createFormatter().format(LONG_CHAIN).formatted;
  assert.equal(
    formatted,
    "note(\"c3 e3 g3\")\n  .sound(\"sawtooth\")\n  .gain(0.7)\n  .lpf(1200)\n  .room(0.3)\n  .delay(0.25)\n  .compress(0.8)\n  .pan(-0.5)\n  .clip(0.5)",
  );
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("leading-dot and compact collapse author line breaks when the chain fits", () => {
  const source = 'note("c3").sound("sawtooth").gain(0.7)';
  const brokenSource = 'note("c3")\n  .sound("sawtooth")\n  .gain(0.7)';
  for (const chainStyle of ["leading-dot", "compact"] as const) {
    const formatted = createFormatter({ chainStyle }).format(brokenSource).formatted;
    assert.equal(formatted, source, chainStyle);
    assert.equal(createFormatter({ chainStyle }).format(formatted).formatted, formatted);
  }
});

test("preserve keeps author line breaks when the chain fits", () => {
  const source = 'note("c3")\n  .sound("sawtooth")\n  .gain(0.7)';
  const formatted = createFormatter({ chainStyle: "preserve" }).format(source).formatted;
  assert.equal(formatted, source);
  assert.equal(createFormatter({ chainStyle: "preserve" }).format(formatted).formatted, formatted);
});

test("preserve breaks long chains on width", () => {
  const formatted = createFormatter({ chainStyle: "preserve" }).format(LONG_CHAIN).formatted;
  assert.equal(formatted, LONG_BROKEN);
  assert.equal(createFormatter({ chainStyle: "preserve" }).format(formatted).formatted, formatted);
});

test("chainStyle config accepts all documented values", () => {
  for (const chainStyle of ["preserve", "leading-dot", "compact"] as const) {
    const formatter = createFormatter({ chainStyle });
    assert.equal(formatter.format(LONG_CHAIN).metadata.partial, false);
  }
  assert.throws(() => createFormatter({ chainStyle: "broken" as never }));
});

test("incomplete chains are preserved verbatim", () => {
  const source = 'note("c3").gain(';
  assert.equal(createFormatter().format(source).formatted, source);
  assert.equal(createFormatter({ chainStyle: "leading-dot" }).format(source).formatted, source);
});

test("nested chains in call arguments break with consistent indentation", () => {
  const long =
    'note("c3 e3 g3").sound("sawtooth").gain(0.7).lpf(1200).room(0.3).delay(0.25).compress(0.8).pan(-0.5).clip(0.5)';
  const source = `foo(${long}, ${long})`;
  const formatted = createFormatter().format(source).formatted;
  assert.match(formatted, /foo\(\n  note\("c3 e3 g3"\)\n    \.sound/);
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("chains in arrays and objects format and remain idempotent", () => {
  const long =
    'note("c3 e3 g3").sound("sawtooth").gain(0.7).lpf(1200).room(0.3).delay(0.25).compress(0.8).pan(-0.5).clip(0.5)';
  const arraySource = `[${long}, ${long}]`;
  const objectSource = `{ a: ${long} }`;
  for (const source of [arraySource, objectSource]) {
    const formatted = createFormatter().format(source).formatted;
    assert.equal(createFormatter().format(formatted).formatted, formatted);
  }
});

test("parenthesized receivers keep inner chains independent", () => {
  const long =
    'note("c3 e3 g3").sound("sawtooth").gain(0.7).lpf(1200).room(0.3).delay(0.25).compress(0.8).pan(-0.5).clip(0.5)';
  const source = `(${long}).lpf(200)`;
  const formatted = createFormatter().format(source).formatted;
  assert.match(formatted, /^\(note\("c3 e3 g3"\)\n  \.sound/);
  assert.match(formatted, /\.clip\(0\.5\)\)\n  \.lpf\(200\)$/);
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("chains with comments in their gaps are preserved verbatim", () => {
  const source = 'note("c3")\n  // layer\n  .gain(0.7)';
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, source);
  assert.equal(createFormatter({ chainStyle: "preserve" }).format(source).formatted, source);
  assert.equal(createFormatter({ chainStyle: "compact" }).format(source).formatted, source);
});
