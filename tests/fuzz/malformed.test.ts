import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../src/index";

const CHARS = [
  "a",
  " ",
  "\n",
  '"',
  "'",
  "`",
  "(",
  ")",
  "[",
  "]",
  "{",
  "}",
  "+",
  ".",
  "$",
  ":",
  "/",
  "*",
  "😀",
  "é",
  "\u0000",
];

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test("fuzz: malformed and Unicode-heavy input does not crash", () => {
  const random = rng(2024);
  const formatter = createFormatter();
  for (let i = 0; i < 500; i += 1) {
    const length = Math.floor(random() * 80);
    let source = "";
    for (let j = 0; j < length; j += 1) {
      source += CHARS[Math.floor(random() * CHARS.length)]!;
    }

    let result;
    try {
      result = formatter.format(source);
    } catch (error) {
      assert.fail(`formatter threw on input ${JSON.stringify(source)}: ${String(error)}`);
    }

    assert.equal(typeof result.formatted, "string");
    assert.equal(result.formatted, formatter.format(source).formatted);
  }
});