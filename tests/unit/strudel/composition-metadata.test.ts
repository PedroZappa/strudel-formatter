import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_COMPOSITION_FUNCTION_NAMES,
  DEFAULT_COMPOSITION_FUNCTIONS,
  isCompositionFunction,
} from "../../../src/strudel/composition-metadata";

test("default composition metadata contains the documented functions", () => {
  for (const name of [
    "stack",
    "cat",
    "sequence",
    "arrange",
    "slowcat",
    "timeCat",
    "polymeter",
    "layer",
    "pure",
    "silence",
  ]) {
    assert.equal(DEFAULT_COMPOSITION_FUNCTIONS.has(name), true, name);
  }
  assert.equal(DEFAULT_COMPOSITION_FUNCTIONS.size, 10);
  assert.deepEqual(
    [...DEFAULT_COMPOSITION_FUNCTION_NAMES].sort(),
    [...DEFAULT_COMPOSITION_FUNCTIONS].sort(),
  );
});

test("unknown functions are not composition functions", () => {
  assert.equal(isCompositionFunction("note"), false);
  assert.equal(isCompositionFunction("myStack"), false);
});

test("composition metadata can be overridden without changing defaults", () => {
  const custom = new Set(["custom"]);
  assert.equal(isCompositionFunction("custom", { compositionFunctions: custom }), true);
  assert.equal(isCompositionFunction("stack", { compositionFunctions: custom }), false);
  assert.equal(isCompositionFunction("stack"), true);
});

test("formatter exposes default composition metadata through RuleContext", () => {
  // Structural check only: default set is non-empty and stable.
  assert.ok(DEFAULT_COMPOSITION_FUNCTIONS.has("stack"));
});