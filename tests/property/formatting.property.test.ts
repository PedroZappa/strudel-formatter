import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../src/index";
import { createCstView } from "../../src/parser/cst-view";
import { parseStrudel } from "../../src/parser/strudel-parser";
import { createSourceDocument } from "../../src/source/source-document";

const SEEDS = [
  'note("c3 e3 g3").sound("sawtooth").gain(0.7)',
  "const x = [1, 2, 3]",
  "const f = (a) => a + 1",
  "stack(s(\"bd\"), s(\"hh*8\"))",
  'const t = `value ${a + b}`',
  'foo(bar(1), baz(2))',
  "a.b.c",
  's("bd").gain( 0.5 )',
];

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function literalInventory(source: string) {
  const strings: string[] = [];
  const templates: string[] = [];
  const comments: string[] = [];
  const cst = createCstView(parseStrudel(source), createSourceDocument(source));
  for (const node of cst.nodes()) {
    if (node.kind === "string") strings.push(node.text.slice(1, -1));
    if (node.kind === "template_string") templates.push(node.text);
    if (node.kind === "comment") comments.push(node.text);
  }
  return { strings, templates, comments };
}

test("property: formatting is idempotent and deterministic", () => {
  const random = rng(12345);
  const formatter = createFormatter();
  for (let i = 0; i < 200; i += 1) {
    const seed = SEEDS[Math.floor(random() * SEEDS.length)]!;
    const formatted = formatter.format(seed).formatted;
    const again = formatter.format(formatted).formatted;
    assert.equal(again, formatted, `idempotency failed for: ${seed}`);
    assert.equal(formatter.format(seed).formatted, formatted, `determinism failed for: ${seed}`);
  }
});

test("property: literal inventories are preserved", () => {
  const random = rng(999);
  const formatter = createFormatter();
  for (let i = 0; i < 100; i += 1) {
    const seed = SEEDS[Math.floor(random() * SEEDS.length)]!;
    const formatted = formatter.format(seed).formatted;
    assert.deepEqual(literalInventory(formatted), literalInventory(seed));
  }
});

test("property: range formatting preserves surrounding source", () => {
  const random = rng(7);
  const formatter = createFormatter();
  for (let i = 0; i < 100; i += 1) {
    const seed = SEEDS[Math.floor(random() * SEEDS.length)]!;
    const formatted = formatter.format(seed).formatted;
    const start = Math.floor(random() * (formatted.length + 1));
    const end = Math.min(formatted.length, start + Math.floor(random() * 20));
    const rangeResult = formatter.formatRange(formatted, {
      startUtf16: start,
      endUtf16: end,
    });
    const prefix = formatted.slice(0, start);
    const suffix = formatted.slice(end);
    assert.ok(rangeResult.formatted.startsWith(prefix));
    assert.ok(rangeResult.formatted.endsWith(suffix));
  }
});