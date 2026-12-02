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

const BROKEN_CHAIN = "a\n  .b()\n  .c()";

test("per-call profiles match the equivalent instance profile", () => {
  const byInstance = createFormatter({ profile: "preserve" }).format(BROKEN_CHAIN);
  const byRequest = createFormatter().format(BROKEN_CHAIN, { profile: "preserve" });

  assert.equal(byRequest.formatted, byInstance.formatted);
  assert.equal(byRequest.formatted, BROKEN_CHAIN);
});

test("explicit per-call options override the per-call profile preset", () => {
  const result = createFormatter().format(BROKEN_CHAIN, {
    profile: "preserve",
    chainStyle: "compact",
  });

  assert.equal(result.formatted, "a.b().c()");
});

test("a request profile overrides instance-level explicit options", () => {
  const result = createFormatter({ chainStyle: "compact" }).format(BROKEN_CHAIN, {
    profile: "preserve",
  });

  assert.equal(result.formatted, BROKEN_CHAIN);
});

test("instance-level explicit options survive unrelated per-call options", () => {
  const result = createFormatter({
    profile: "compact",
    chainStyle: "preserve",
  }).format(BROKEN_CHAIN, { semi: true });

  assert.equal(result.formatted, "a\n  .b()\n  .c();");
});