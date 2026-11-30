import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";
import { text, verbatim } from "../../../src/layout/builders";
import type { CstNode, CstView } from "../../../src/parser/cst-types";
import { createSourceDocument } from "../../../src/source/source-document";
import {
  createBootstrapDispatch,
  createRuleDispatch,
  formatNode,
  KNOWN_NAMED_NODE_KINDS,
} from "../../../src/rules/dispatch";
import type {
  FormatDiagnostic,
  Formatter,
} from "../../../src/api/types";
import type { FormatRule, RuleContext } from "../../../src/rules/types";
import { DEFAULT_FORMAT_CONFIG } from "../../../src/config/defaults";
import nodeTypesSummary from "../../../spikes/phase0-output/node-types-summary.json";

function makeNode(kind: string, nodeText: string, startUtf16 = 0): CstNode {
  const span = {
    startUtf16,
    endUtf16: startUtf16 + nodeText.length,
    startPosition: { row: 0, utf16Column: startUtf16 },
    endPosition: { row: 0, utf16Column: startUtf16 + nodeText.length },
  };

  return {
    kind,
    named: true,
    span,
    text: nodeText,
    isError: false,
    isMissing: false,
    hasError: false,
    field: () => undefined,
    fieldAll: () => [],
    children: () => [],
    namedChildren: () => [],
    childByFieldOrFallback: () => undefined,
  };
}

function makeContext(diagnostics: FormatDiagnostic[]): RuleContext {
  const source = createSourceDocument("raw text");
  const root = makeNode("source_file", source.text);
  const cst: CstView = {
    root,
    source,
    descendantForRange: () => undefined,
    nodes: () => [root],
  };

  return {
    config: DEFAULT_FORMAT_CONFIG,
    source,
    cst,
    protectedRanges: new Map(),
    comments: new Map(),
    metadata: {},
    diagnostics: {
      add(diagnostic) {
        diagnostics.push(diagnostic);
      },
    },
  };
}

test("bootstrap dispatch registers every Phase 0 named node kind", () => {
  const expected = [...nodeTypesSummary.namedTypes].sort();

  assert.deepEqual([...KNOWN_NAMED_NODE_KINDS].sort(), expected);

  const dispatch = createBootstrapDispatch();
  for (const kind of expected) {
    assert.notEqual(dispatch.ruleFor(makeNode(kind, "x")), undefined, kind);
  }
});

test("custom dispatch resolves only registered node kinds", () => {
  const customRule: FormatRule = (node) => text(`formatted:${node.kind}`);
  const dispatch = createRuleDispatch(new Map([["identifier", customRule]]));

  assert.equal(dispatch.ruleFor(makeNode("identifier", "x")), customRule);
  assert.equal(dispatch.ruleFor(makeNode("source_file", "x")), undefined);
});

test("formatNode uses a registered rule without adding diagnostics", () => {
  const customRule: FormatRule = (node) => text(`formatted:${node.kind}`);
  const dispatch = createRuleDispatch(new Map([["identifier", customRule]]));
  const diagnostics: FormatDiagnostic[] = [];

  const doc = formatNode(makeNode("identifier", "x"), makeContext(diagnostics), dispatch);

  assert.deepEqual(doc, text("formatted:identifier"));
  assert.deepEqual(diagnostics, []);
});

test("formatNode preserves unknown syntax and reports UNSUPPORTED_SYNTAX", () => {
  const diagnostics: FormatDiagnostic[] = [];
  const node = makeNode("mystery", "raw", 4);

  const doc = formatNode(node, makeContext(diagnostics), createRuleDispatch(new Map()));

  assert.deepEqual(doc, verbatim("raw"));
  assert.deepEqual(diagnostics, [
    {
      code: "UNSUPPORTED_SYNTAX",
      severity: "warning",
      message: "Unsupported syntax node (mystery) was preserved verbatim",
      startUtf16: 4,
      endUtf16: 7,
    },
  ]);
});

test("bootstrap dispatch keeps valid and incomplete formatting diagnostic-free of unsupported-syntax warnings", () => {
  const formatter: Formatter = createFormatter();
  const sources = ['$: note("c3 e3").gain(0.7)\n', '$: note("c3"\n'];

  for (const source of sources) {
    const result = formatter.format(source);
    assert.equal(result.formatted, source);
    assert.equal(
      result.diagnostics.some(
        (diagnostic) => diagnostic.code === "UNSUPPORTED_SYNTAX",
      ),
      false,
    );
  }
});
