import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";
import { resolveConfig } from "../../../src/config/resolve";

test("profiles apply documented presets", () => {
  assert.equal(resolveConfig({ profile: "compact" }).chainStyle, "compact");
  assert.equal(resolveConfig({ profile: "compact" }).multilineCalls, "never");
  assert.equal(resolveConfig({ profile: "expanded" }).multilineCalls, "always");
  assert.equal(resolveConfig({ profile: "preserve" }).chainStyle, "preserve");
  assert.equal(resolveConfig({ profile: "standard" }).profile, "standard");
});

test("explicit options override profile presets", () => {
  const resolved = resolveConfig({ profile: "compact", chainStyle: "preserve" });
  assert.equal(resolved.chainStyle, "preserve");
  assert.equal(resolved.profile, "compact");
});

test("profiles run through the public formatter", () => {
  const formatter = createFormatter({ profile: "compact" });
  assert.equal(typeof formatter.format("note(1)").formatted, "string");
});