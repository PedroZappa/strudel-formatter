import assert from "node:assert/strict";
import test from "node:test";

import { createCstView } from "../../../src/parser/cst-view";
import type { CstNode, CstView } from "../../../src/parser/cst-types";
import { parseStrudel } from "../../../src/parser/strudel-parser";
import { readChainView, type ChainView } from "../../../src/rules/chains";
import { createSourceDocument } from "../../../src/source/source-document";
import type { SourceDocument } from "../../../src/source/types";

const CHAIN_NODE_KINDS: ReadonlySet<string> = new Set([
  "call_expression",
  "member_expression",
  "subscript_expression",
]);

function parse(source: string): { document: SourceDocument; cst: CstView } {
  const document = createSourceDocument(source);
  return { document, cst: createCstView(parseStrudel(source), document) };
}

function firstChainNode(cst: CstView): CstNode | undefined {
  for (const node of cst.nodes()) {
    if (CHAIN_NODE_KINDS.has(node.kind)) return node;
  }
  return undefined;
}

function viewFor(source: string): ChainView | undefined {
  const { document, cst } = parse(source);
  const node = firstChainNode(cst);
  return node ? readChainView(node, document) : undefined;
}

function reconstruct(view: ChainView): string {
  return view.receiver.text + view.steps.map((step) => step.gap + step.text).join("");
}

test("method calls flatten into source-ordered steps", () => {
  const source = 'note("c3").gain(0.7).lpf(1200)';
  const view = viewFor(source);

  assert.ok(view);
  assert.equal(view.root.text, source);
  assert.equal(view.receiver.text, 'note("c3")');
  assert.deepEqual(
    view.steps.map((step) => step.kind),
    ["call", "call"],
  );
  assert.deepEqual(
    view.steps.map((step) => step.property?.text),
    ["gain", "lpf"],
  );
  assert.deepEqual(
    view.steps.map((step) => step.arguments?.text),
    ["(0.7)", "(1200)"],
  );
  assert.deepEqual(
    view.steps.map((step) => step.text),
    [".gain(0.7)", ".lpf(1200)"],
  );
  assert.deepEqual(
    view.steps.map((step) => step.gap),
    ["", ""],
  );
  assert.equal(view.hasComments, false);
  assert.equal(reconstruct(view), source);
  assert.ok(view.steps[0]!.span.startUtf16 < view.steps[1]!.span.startUtf16);
});

test("member and subscript access are chain links", () => {
  const members = viewFor("a.b.c");
  assert.ok(members);
  assert.equal(members.receiver.text, "a");
  assert.deepEqual(
    members.steps.map((step) => [step.kind, step.text]),
    [
      ["member", ".b"],
      ["member", ".c"],
    ],
  );
  assert.equal(reconstruct(members), "a.b.c");

  const subscripts = viewFor('s("bd")[i].gain(0.5)');
  assert.ok(subscripts);
  assert.deepEqual(
    subscripts.steps.map((step) => step.kind),
    ["subscript", "call"],
  );
  assert.equal(subscripts.steps[0]!.index?.text, "i");
  assert.equal(subscripts.steps[1]!.property?.text, "gain");
  assert.deepEqual(
    subscripts.steps.map((step) => step.text),
    ["[i]", ".gain(0.5)"],
  );
  assert.equal(reconstruct(subscripts), 's("bd")[i].gain(0.5)');
});

test("nested chains in arguments remain separate views", () => {
  const source = 'note("c3").gain(s("bd").speed(2)).room(0.3)';
  const { document, cst } = parse(source);
  const outer = viewFor(source);
  assert.ok(outer);
  assert.deepEqual(
    outer.steps.map((step) => step.property?.text),
    ["gain", "room"],
  );

  const argumentsNode = outer.steps[0]!.arguments;
  assert.ok(argumentsNode);
  const innerNode = argumentsNode
    .namedChildren()
    .find((child) => CHAIN_NODE_KINDS.has(child.kind));
  assert.ok(innerNode);
  const inner = readChainView(innerNode, document);
  assert.ok(inner);
  assert.equal(inner.receiver.text, 's("bd")');
  assert.deepEqual(
    inner.steps.map((step) => step.text),
    [".speed(2)"],
  );

  assert.equal(cst.root.text, source);
  assert.equal(reconstruct(outer), source);
});

test("parenthesized receivers are kept intact, with nested chains inside", () => {
  const source = '(note("c3").gain(0.7)).lpf(200)';
  const { document } = parse(source);
  const view = viewFor(source);

  assert.ok(view);
  assert.equal(view.receiver.kind, "parenthesized_expression");
  assert.equal(view.receiver.text, '(note("c3").gain(0.7))');
  assert.deepEqual(
    view.steps.map((step) => step.text),
    [".lpf(200)"],
  );
  assert.equal(reconstruct(view), source);

  const expression = view.receiver.field("expression");
  assert.ok(expression);
  const inner = readChainView(expression, document);
  assert.ok(inner);
  assert.deepEqual(
    inner.steps.map((step) => step.text),
    [".gain(0.7)"],
  );
});

test("gaps, comments, Unicode, and CRLF are preserved verbatim", () => {
  const lineComment = 'note("c3")\n  // layer\n  .gain(0.7)';
  const view = viewFor(lineComment);
  assert.ok(view);
  assert.equal(view.steps[0]!.gap, "\n  // layer\n  ");
  assert.equal(view.steps[0]!.hasGapComments, true);
  assert.equal(view.hasComments, true);
  assert.equal(view.steps[0]!.text, ".gain(0.7)");
  assert.equal(reconstruct(view), lineComment);

  const blockComment = 'note("c3") /* x */ .gain(0.7)';
  const blockView = viewFor(blockComment);
  assert.ok(blockView);
  assert.equal(blockView.steps[0]!.gap, " /* x */ ");
  assert.equal(blockView.hasComments, true);
  assert.equal(reconstruct(blockView), blockComment);

  const unicode = 'note("😀")\r\n  .gain(0.7)';
  const unicodeView = viewFor(unicode);
  assert.ok(unicodeView);
  assert.equal(unicodeView.steps[0]!.gap, "\r\n  ");
  assert.equal(
    unicodeView.steps[0]!.span.startUtf16,
    unicode.indexOf(".gain"),
  );
  assert.equal(unicodeView.steps[0]!.span.startPosition.row, 1);
  assert.equal(reconstruct(unicodeView), unicode);
});

test("optional chaining and curried calls keep their original selectors", () => {
  const optional = viewFor("a?.b().c?.d");
  assert.ok(optional);
  assert.deepEqual(
    optional.steps.map((step) => step.selector),
    ["?.", ".", "?."],
  );
  assert.deepEqual(
    optional.steps.map((step) => step.kind),
    ["call", "member", "member"],
  );
  assert.equal(reconstruct(optional), "a?.b().c?.d");

  const optionalSubscript = viewFor("a?.[0].gain(1)");
  assert.ok(optionalSubscript);
  assert.equal(optionalSubscript.steps[0]!.text, "?.[0]");
  assert.equal(reconstruct(optionalSubscript), "a?.[0].gain(1)");

  const curried = viewFor("f()()");
  assert.ok(curried);
  assert.equal(curried.receiver.text, "f()");
  assert.deepEqual(
    curried.steps.map((step) => [step.kind, step.selector, step.text]),
    [["call", "(", "()"]],
  );
  assert.equal(reconstruct(curried), "f()()");
});

test("non-chains and error-bearing chains have no view", () => {
  assert.equal(viewFor('note("c3")'), undefined);
  assert.equal(viewFor("x = 1"), undefined);
  assert.equal(viewFor("a + b"), undefined);
  assert.equal(viewFor('note("c3").gain('), undefined);
  assert.equal(viewFor('note("c3").gain(0.7'), undefined);
});
