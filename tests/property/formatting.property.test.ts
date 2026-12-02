import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter, FormatterConfigError } from "../../src/index";
import { createCstView } from "../../src/parser/cst-view";
import { parseStrudel } from "../../src/parser/strudel-parser";
import { createSourceDocument } from "../../src/source/source-document";
import {
  createRng,
  generateStructuredSource,
  generateValidSource,
} from "./generators";

const SEEDS = [2024, 7, 999, 12345, 424242, 31337, 8675309, 42];
const TOKEN_KINDS = new Set([
  "identifier",
  "number",
  "string",
  "template_string",
  "comment",
]);

function inventory(source: string) {
  const view = createCstView(parseStrudel(source), createSourceDocument(source));
  const result = {
    strings: [] as string[],
    templates: [] as string[],
    comments: [] as string[],
    tokens: [] as string[],
  };
  for (const node of view.nodes()) {
    if (node.kind === "string") result.strings.push(node.text);
    if (node.kind === "template_string") result.templates.push(node.text);
    if (node.kind === "comment") result.comments.push(node.text);
    if (TOKEN_KINDS.has(node.kind) && node.children().length === 0) {
      result.tokens.push(`${node.kind}:${node.text}`);
    }
  }
  return result;
}

test("property: structured valid and malformed sources format deterministically", () => {
  const formatter = createFormatter();
  let cases = 0;

  for (const seed of SEEDS) {
    const rng = createRng(seed);
    for (let index = 0; index < 15; index += 1) {
      const source = generateStructuredSource(rng);
      const first = formatter.format(source);
      const second = formatter.format(source);

      assert.equal(second.formatted, first.formatted, `seed ${seed} case ${index}`);
      assert.equal(second.changed, first.changed);
      assert.deepEqual(second.diagnostics, first.diagnostics);
      assert.equal(first.changed, first.formatted !== source);
      cases += 1;
    }
  }
  assert.equal(cases, 120);
});

test("property: structured valid and malformed sources are idempotent", () => {
  const formatter = createFormatter();

  for (const seed of SEEDS) {
    const rng = createRng(seed);
    for (let index = 0; index < 15; index += 1) {
      const source = generateStructuredSource(rng);
      const once = formatter.format(source).formatted;
      const twice = formatter.format(once).formatted;
      assert.equal(twice, once, `seed ${seed} case ${index}`);
    }
  }
});

test("property: valid generated sources preserve literals, comments, and token order", () => {
  const formatter = createFormatter();

  for (const seed of SEEDS) {
    const rng = createRng(seed);
    for (let index = 0; index < 12; index += 1) {
      const source = generateValidSource(rng);
      const result = formatter.format(source);
      assert.deepEqual(
        inventory(result.formatted),
        inventory(source),
        `seed ${seed} case ${index}`,
      );
    }
  }
});

test("property: range formatting preserves the surrounding source for generated inputs", () => {
  const formatter = createFormatter();

  for (const seed of SEEDS) {
    const rng = createRng(seed);
    for (let index = 0; index < 12; index += 1) {
      const source = formatter.format(generateValidSource(rng)).formatted;
      const document = createSourceDocument(source);
      const view = createCstView(parseStrudel(source), document);
      const candidates = [...view.nodes()].filter(
        (node) =>
          node.kind === "call_expression" &&
          !node.isError &&
          !node.isMissing &&
          !node.hasError &&
          node.span.endUtf16 > node.span.startUtf16,
      );
      if (candidates.length === 0) continue;

      const node = candidates[Math.floor(rng() * candidates.length)]!;
      const { startUtf16: start, endUtf16: end } = node.span;
      const result = formatter.formatRange(source, { startUtf16: start, endUtf16: end });

      assert.ok(
        result.formatted.startsWith(source.slice(0, start)),
        `prefix changed for seed ${seed} case ${index}`,
      );
      assert.ok(
        result.formatted.endsWith(source.slice(end)),
        `suffix changed for seed ${seed} case ${index}`,
      );
    }
  }
});

const INVALID_CONFIGS: readonly unknown[] = [
  { unknownOption: true },
  { tabWidth: 1.5 },
  { tabWidth: 0 },
  { printWidth: Number.NaN },
  { quoteStyle: "sometimes" },
  { semi: "yes" },
  { blankLines: { maxConsecutive: -1 } },
  { miniNotation: { preserveContent: false } },
  { profile: "unknown" },
  { errorPolicy: "ignore" },
];

test("property: invalid generated configurations throw before parsing", () => {
  const rng = createRng(5150);

  for (let index = 0; index < 50; index += 1) {
    const invalid = INVALID_CONFIGS[Math.floor(rng() * INVALID_CONFIGS.length)]!;
    assert.throws(
      () => createFormatter(invalid as never),
      FormatterConfigError,
      `case ${index}: ${JSON.stringify(invalid)}`,
    );
    assert.throws(
      () => createFormatter().format("note(1)", invalid as never),
      FormatterConfigError,
      `per-call case ${index}: ${JSON.stringify(invalid)}`,
    );
  }
});
