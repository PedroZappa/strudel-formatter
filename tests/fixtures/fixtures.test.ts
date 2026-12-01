import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { createFormatter } from "../../src/index";
import type { PartialFormatConfig } from "../../src/config/schema";
import { createCstView } from "../../src/parser/cst-view";
import { parseStrudel } from "../../src/parser/strudel-parser";
import { createSourceDocument } from "../../src/source/source-document";

const ROOT = path.resolve(__dirname, "../../..");
const FIXTURES_DIR = path.join(ROOT, "tests", "fixtures");

interface ExpectedDiagnostics {
  readonly codes: readonly string[];
  readonly partial?: boolean;
}

interface FixtureCase {
  readonly name: string;
  readonly input: string;
  readonly expected: string;
  readonly options: PartialFormatConfig | undefined;
  readonly diagnostics: ExpectedDiagnostics | undefined;
}

function loadCases(): FixtureCase[] {
  const cases: FixtureCase[] = [];

  for (const category of readDirectories(FIXTURES_DIR)) {
    for (const name of readDirectories(path.join(FIXTURES_DIR, category))) {
      const directory = path.join(FIXTURES_DIR, category, name);
      const configFile = path.join(directory, "config.json");
      const diagnosticsFile = path.join(directory, "diagnostics.json");

      cases.push({
        name: `${category}/${name}`,
        input: fs.readFileSync(path.join(directory, "input.strdl"), "utf8"),
        expected: fs.readFileSync(path.join(directory, "expected.strdl"), "utf8"),
        options: fs.existsSync(configFile)
          ? (JSON.parse(fs.readFileSync(configFile, "utf8")) as PartialFormatConfig)
          : undefined,
        diagnostics: fs.existsSync(diagnosticsFile)
          ? (JSON.parse(
              fs.readFileSync(diagnosticsFile, "utf8"),
            ) as ExpectedDiagnostics)
          : undefined,
      });
    }
  }

  return cases;
}

function readDirectories(directory: string): string[] {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function viewFor(source: string) {
  return createCstView(parseStrudel(source), createSourceDocument(source));
}

function normalizeTemplateSubstitutions(source: string): string {
  let result = "";
  let index = 0;
  while (index < source.length) {
    if (source.startsWith("${", index)) {
      result += "${}";
      let depth = 1;
      index += 2;
      while (index < source.length && depth > 0) {
        const char = source[index]!;
        if (char === "{") depth += 1;
        else if (char === "}") depth -= 1;
        index += 1;
      }
      continue;
    }
    result += source[index]!;
    index += 1;
  }
  return result;
}

function literalInventory(source: string) {
  const strings: string[] = [];
  const templates: string[] = [];
  const comments: string[] = [];

  for (const node of viewFor(source).nodes()) {
    if (node.kind === "string") strings.push(node.text.slice(1, -1));
    if (node.kind === "template_string") templates.push(normalizeTemplateSubstitutions(node.text));
    if (node.kind === "comment") comments.push(node.text);
  }

  return { strings, templates, comments };
}

function normalizedShape(source: string): string[] {
  const shape: string[] = [];

  const visit = (node: ReturnType<typeof viewFor>["root"]): void => {
    if (
      node.kind === "string" ||
      node.kind === "template_string" ||
      node.kind === "comment"
    ) {
      shape.push(node.kind);
      return;
    }

    if (node.kind === "arrow_function") {
      // Arrow parameter parentheses are configuration-controlled.
      shape.push(`arrow_function${node.named ? "*" : ""}`);
      for (const child of node.children()) {
        if (child.kind === "formal_parameters") {
          for (const parameter of child.fieldAll("parameter")) visit(parameter);
        } else {
          visit(child);
        }
      }
      return;
    }

    const children = node.children();
    if (children.length === 0) {
      // Semicolons and commas are configuration-controlled punctuation.
      if (node.kind !== ";" && node.kind !== ",") {
        shape.push(`${node.kind}:${node.text}`);
      }
      return;
    }

    shape.push(`${node.kind}${node.named ? "*" : ""}`);
    for (const child of children) visit(child);
  };

  visit(viewFor(source).root);
  return shape;
}

for (const fixture of loadCases()) {
  test(`fixture: ${fixture.name}`, () => {
    const formatter = createFormatter(fixture.options);
    const result = formatter.format(fixture.input);

    assert.equal(result.formatted, fixture.expected);
    assert.equal(result.changed, fixture.input !== fixture.expected);

    const expectedCodes = fixture.diagnostics?.codes ?? [];
    assert.deepEqual(
      result.diagnostics.map((diagnostic) => diagnostic.code),
      expectedCodes,
    );
    assert.equal(
      result.metadata.partial,
      fixture.diagnostics?.partial ?? false,
    );

    const again = formatter.format(fixture.expected);
    assert.equal(again.formatted, fixture.expected);
    assert.equal(again.changed, false);

    const before = literalInventory(fixture.input);
    const after = literalInventory(fixture.expected);
    assert.deepEqual(after, before);

    assert.deepEqual(
      normalizedShape(fixture.expected),
      normalizedShape(fixture.input),
    );
  });
}
