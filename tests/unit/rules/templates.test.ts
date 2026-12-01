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