import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

test("unknown and user-defined functions use generic call formatting", () => {
  const source = "myFn(  a , b , )";
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, "myFn(a, b)");
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("unknown functions with chains and nested calls format generically", () => {
  const source =
    'outer(inner( 1 ), myHelper( 2 , 3 )).step( 4 ).finish( 5 )';
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, "outer(inner(1), myHelper(2, 3)).step(4).finish(5)");
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("known composition names do not receive special formatting", () => {
  const generic = createFormatter().format("myFn(1, 2)").formatted;
  const composed = createFormatter().format("stack(1, 2)").formatted;
  assert.equal(composed, generic.replace("myFn", "stack"));
});

test("unknown functions do not produce unsupported-syntax diagnostics", () => {
  const result = createFormatter().format("customFn(x).chain(y)");
  assert.equal(
    result.diagnostics.some((diagnostic) => diagnostic.code === "UNSUPPORTED_SYNTAX"),
    false,
  );
  assert.equal(result.metadata.partial, false);
});