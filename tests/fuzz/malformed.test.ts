import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../src/index";
import { createRng, generateFuzzSource } from "../property/generators";

test("fuzz: structured malformed and Unicode-heavy input does not crash", () => {
  const rng = createRng(2024);
  const formatter = createFormatter();

  for (let index = 0; index < 500; index += 1) {
    const source = generateFuzzSource(rng);

    let result;
    try {
      result = formatter.format(source);
    } catch (error) {
      assert.fail(`formatter threw on input ${JSON.stringify(source)}: ${String(error)}`);
    }

    assert.equal(typeof result.formatted, "string");
    assert.equal(
      result.formatted,
      formatter.format(source).formatted,
      `nondeterministic output for ${JSON.stringify(source)}`,
    );
  }
});

test("fuzz: structured sources with mixed line endings stay deterministic", () => {
  const rng = createRng(777);
  const formatter = createFormatter();

  for (let index = 0; index < 200; index += 1) {
    const source = generateFuzzSource(rng);
    if (!source.includes("\r")) continue;

    const first = formatter.format(source);
    const second = formatter.format(source);
    assert.equal(second.formatted, first.formatted);
    assert.deepEqual(second.diagnostics, first.diagnostics);
  }
});
