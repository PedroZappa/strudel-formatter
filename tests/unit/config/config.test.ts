import assert from "node:assert/strict";
import test from "node:test";

import { FormatterConfigError } from "../../../src/api/errors";
import { DEFAULT_FORMAT_CONFIG } from "../../../src/config/defaults";
import { mergeConfigInputs, resolveConfig } from "../../../src/config/resolve";

test("defaults match the documented configuration", () => {
  assert.deepEqual(DEFAULT_FORMAT_CONFIG, {
    tabWidth: 2,
    useTabs: false,
    printWidth: 100,
    quoteStyle: "preserve",
    semi: false,
    trailingComma: "all",
    bracketSpacing: true,
    bracketSameLine: false,
    arrowParens: "always",
    endOfLine: "auto",
    chainStyle: "leading-dot",
    multilineCalls: "auto",
    blankLines: { maxConsecutive: 2, preserveTopLevel: true },
    miniNotation: { preserveContent: true },
    errorPolicy: "safe",
    profile: "standard",
  });
  assert.equal(Object.isFrozen(DEFAULT_FORMAT_CONFIG), true);
});

test("resolveConfig merges nested values and returns immutable complete config", () => {
  const resolved = resolveConfig({
    printWidth: 80,
    blankLines: { maxConsecutive: 1 },
    profile: "compact",
  });

  assert.deepEqual(resolved, {
    ...DEFAULT_FORMAT_CONFIG,
    printWidth: 80,
    chainStyle: "compact",
    multilineCalls: "never",
    blankLines: { maxConsecutive: 1, preserveTopLevel: true },
    profile: "compact",
  });
  assert.equal(Object.isFrozen(resolved), true);
  assert.equal(Object.isFrozen(resolved.blankLines), true);
  assert.equal(Object.isFrozen(resolved.miniNotation), true);
  assert.deepEqual(resolveConfig(), DEFAULT_FORMAT_CONFIG);
});

test("mergeConfigInputs applies per-request overrides on top of instance config", () => {
  const base = resolveConfig({ quoteStyle: "double", tabWidth: 4 });

  assert.deepEqual(
    mergeConfigInputs(base, {
      quoteStyle: "single",
      blankLines: { preserveTopLevel: false },
    }),
    {
      ...base,
      quoteStyle: "single",
      blankLines: { maxConsecutive: 2, preserveTopLevel: false },
    },
  );
});

const invalidConfigs: readonly [string, unknown][] = [
  ["null", null],
  ["array", []],
  ["unknown option", { unknownOption: true }],
  ["non-integer tabWidth", { tabWidth: 1.5 }],
  ["tabWidth below range", { tabWidth: 0 }],
  ["tabWidth above range", { tabWidth: 17 }],
  ["NaN printWidth", { printWidth: Number.NaN }],
  ["printWidth below range", { printWidth: 19 }],
  ["non-boolean semi", { semi: "false" }],
  ["unknown quoteStyle", { quoteStyle: "backtick" }],
  ["unknown profile", { profile: "ultra" }],
  ["unknown nested option", { blankLines: { maxBlankLines: 3 } }],
  ["non-object blankLines", { blankLines: 2 }],
  ["miniNotation false", { miniNotation: { preserveContent: false } }],
];

for (const [name, input] of invalidConfigs) {
  test(`rejects invalid config: ${name}`, () => {
    assert.throws(
      () => resolveConfig(input as never),
      (error: unknown) => error instanceof FormatterConfigError,
    );
  });
}
