import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

function assertCompiles(source: string): void {
  assert.doesNotThrow(() => new Function(source));
}

test("preserves throw with its operand on one line", () => {
  const formatter = createFormatter();
  const result = formatter.format('throw new Error("x")');

  assert.equal(result.formatted, 'throw new Error("x")');
  assert.deepEqual(result.diagnostics, []);
  assertCompiles(result.formatted);
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("preserves throw before a hazardous statement", () => {
  const formatter = createFormatter();
  const result = formatter.format('throw new Error("x");[1].forEach(f)');

  assert.equal(result.formatted, 'throw new Error("x");\n[1].forEach(f)');
  assertCompiles(result.formatted);
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("does not turn throw into a subscript expression", () => {
  const formatter = createFormatter();
  const result = formatter.format("throw [1].forEach(f)");

  assert.equal(result.formatted, "throw [1].forEach(f)");
  assertCompiles(result.formatted);
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("preserves yield with a subscript-like operand", () => {
  const formatter = createFormatter();
  const result = formatter.format("yield [1].forEach(f)");

  assert.equal(result.formatted, "yield [1].forEach(f)");
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("keeps earlier statements formatted before throw", () => {
  const formatter = createFormatter();
  const result = formatter.format("const x=1;throw x");

  assert.equal(result.formatted, "const x = 1\nthrow x");
  assertCompiles(result.formatted);
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("preserves throw inside a block", () => {
  const formatter = createFormatter();
  const source = 'function f() { throw new Error("x") }';
  const result = formatter.format(source);

  assert.equal(result.formatted, 'function f() {\n  throw new Error("x")\n}');
  assertCompiles(result.formatted);
  assert.equal(formatter.format(result.formatted).formatted, result.formatted);
});

test("treats throw as an ordinary identifier when used as a property", () => {
  const formatter = createFormatter();
  const result = formatter.format("const obj = { throw: 1 }");

  assert.equal(result.formatted, "const obj = { throw: 1 }");
});
