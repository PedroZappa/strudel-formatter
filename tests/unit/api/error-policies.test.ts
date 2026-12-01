import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

test("strict refuses formatting when syntax errors are present", () => {
  const source = "const x = [foo(1 +), bar( 2 )]";
  const formatted = createFormatter({ errorPolicy: "strict" }).format(source).formatted;
  assert.equal(formatted, source);
});

test("safe preserves constructs containing syntax errors", () => {
  const source = "const x = [foo(1 +), bar( 2 )]";
  const formatted = createFormatter({ errorPolicy: "safe" }).format(source).formatted;
  assert.equal(formatted, source);
});

test("best-effort formats safe siblings and reports uncertainty", () => {
  const source = "const x = [foo(1 +), bar( 2 )]";
  const result = createFormatter({ errorPolicy: "best-effort" }).format(source);
  assert.equal(result.formatted, "const x = [foo(1 +), bar(2)]");
  assert.equal(result.metadata.partial, true);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "UNSAFE_REGION_PRESERVED"));
  assert.equal(createFormatter({ errorPolicy: "best-effort" }).format(result.formatted).formatted, result.formatted);
});