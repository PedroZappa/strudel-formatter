import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";

test("template literal text is preserved while substitutions are formatted", () => {
  const source = "const x = `hello ${  name  } and ${a   +   b}`;";
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, "const x = `hello ${name} and ${a + b}`");
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("tagged templates format their tag and substitutions", () => {
  const source = "const t = tag`x ${  y  }`;";
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, "const t = tag`x ${y}`");
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("template literal content with mini-notation characters is preserved", () => {
  const source = 'const x = `note("<c3 e3 g3>")`;';
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, 'const x = `note("<c3 e3 g3>")`');
  assert.equal(createFormatter().format(formatted).formatted, formatted);
});

test("incomplete template substitutions are preserved", () => {
  const source = "const x = `value ${a +`;";
  const formatted = createFormatter().format(source).formatted;
  assert.equal(formatted, source);
});

test("mini-notation errors inside template literal content are not syntax errors", () => {
  const source = 'const x = `note("<c3 e3 g3>")`;';
  const result = createFormatter({ errorPolicy: "strict" }).format(source);
  assert.equal(result.formatted, 'const x = `note("<c3 e3 g3>")`');
  assert.equal(result.metadata.parserErrors, 0);
  assert.equal(result.metadata.partial, false);
  assert.equal(
    result.diagnostics.some((diagnostic) => diagnostic.code === "SYNTAX_ERROR"),
    false,
  );
  assert.equal(createFormatter().format(result.formatted).formatted, result.formatted);
});

test("syntax errors inside template substitutions are still reported", () => {
  const source = "const x = `a ${1 +}`;";
  const result = createFormatter({ errorPolicy: "strict" }).format(source);
  assert.equal(result.formatted, source);
  assert.equal(result.metadata.partial, true);
  assert.ok(result.metadata.parserErrors > 0);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "MISSING_SYNTAX"));
});