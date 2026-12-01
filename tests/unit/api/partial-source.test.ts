import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

test("incomplete strings are preserved and reported as partial", () => {
  const source = 's("bd';
  const result = createFormatter().format(source);
  assert.equal(result.formatted, source);
  assert.equal(result.changed, false);
  assert.equal(result.metadata.partial, true);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "SYNTAX_ERROR"));
});

test("incomplete calls are preserved and reported as partial", () => {
  const source = 'stack(\n  s("bd"),\n  s(';
  const result = createFormatter().format(source);
  assert.equal(result.formatted, source);
  assert.equal(result.changed, false);
  assert.equal(result.metadata.partial, true);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "SYNTAX_ERROR"));
});

test("incomplete suffixes are preserved and reported as partial", () => {
  const source = 'note("c3 e3").sound(';
  const result = createFormatter().format(source);
  assert.equal(result.formatted, source);
  assert.equal(result.changed, false);
  assert.equal(result.metadata.partial, true);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "MISSING_SYNTAX"));
});

test("best-effort can format safe siblings in partial source", () => {
  const source = 'const x = [safe( 1 ), broken( 2 +]';
  const result = createFormatter({ errorPolicy: "best-effort" }).format(source);
  assert.equal(result.metadata.partial, true);
  assert.match(result.formatted, /safe\(1\)/);
});