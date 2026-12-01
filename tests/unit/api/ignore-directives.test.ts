import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

test("single-statement ignore directive preserves the next statement", () => {
  const source = "// strudel-format-ignore\nnote(\"c3\").gain( 0.7 )";
  const result = createFormatter().format(source);
  assert.equal(result.formatted, source);
  assert.equal(result.changed, false);
});

test("region ignore directives preserve contained statements", () => {
  const source =
    "// strudel-format-ignore-start\n\nconst x = note(\"c3\").gain( 0.7 )\n\n// strudel-format-ignore-end";
  const result = createFormatter().format(source);
  assert.equal(result.formatted, source);
  assert.equal(result.changed, false);
});

test("malformed and unmatched directives are reported", () => {
  const malformed = createFormatter().format(
    "// strudel-format-ignore-foo\nnote(\"c3\").gain( 0.7 )",
  );
  assert.ok(
    malformed.diagnostics.some(
      (diagnostic) => diagnostic.code === "INVALID_IGNORE_DIRECTIVE",
    ),
  );

  const unmatchedStart = createFormatter().format(
    "// strudel-format-ignore-start\nnote(\"c3\").gain( 0.7 )",
  );
  assert.ok(
    unmatchedStart.diagnostics.some(
      (diagnostic) => diagnostic.code === "INVALID_IGNORE_DIRECTIVE",
    ),
  );

  const unmatchedEnd = createFormatter().format(
    "// strudel-format-ignore-end\nnote(\"c3\").gain( 0.7 )",
  );
  assert.ok(
    unmatchedEnd.diagnostics.some(
      (diagnostic) => diagnostic.code === "INVALID_IGNORE_DIRECTIVE",
    ),
  );
});

test("ignore directives are idempotent", () => {
  const source = "// strudel-format-ignore\nnote(\"c3\").gain( 0.7 )";
  const formatted = createFormatter().format(source).formatted;
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});