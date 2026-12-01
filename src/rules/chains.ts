import {
  concat,
  group,
  indent,
  softline,
  text,
  verbatim,
} from "../layout/builders";
import type { Doc } from "../layout/doc";
import type { CstNode, SourceSpan } from "../parser/cst-types";
import type { SourceDocument } from "../source/types";
import { callExpressionRule } from "./calls";
import { formatNode } from "./dispatch";
import { memberExpressionRule, subscriptExpressionRule } from "./expressions";
import type { FormatRule, RuleContext } from "./types";

export type ChainStepKind = "call" | "member" | "subscript";

/**
 * One link of a chain, expressed as source text relative to the preceding link.
 * `text` starts at `selector` (`.`, `?.`, `[`, or `(`) and never includes the
 * receiver or earlier steps. `gap` holds the exact trivia between them.
 */
export interface ChainStep {
  readonly kind: ChainStepKind;
  readonly node: CstNode;
  readonly span: SourceSpan;
  readonly text: string;
  readonly gap: string;
  readonly selector: string;
  readonly property?: CstNode;
  readonly index?: CstNode;
  readonly arguments?: CstNode;
  readonly hasGapComments: boolean;
}

/** An ordered, lossless view of a nested call/member/subscript expression. */
export interface ChainView {
  readonly root: CstNode;
  readonly receiver: CstNode;
  readonly steps: readonly ChainStep[];
  readonly hasComments: boolean;
}

interface ChainParts {
  readonly receiver: CstNode;
  readonly steps: readonly ChainStep[];
}

const CHAIN_NODE_KINDS: ReadonlySet<string> = new Set([
  "call_expression",
  "member_expression",
  "subscript_expression",
]);

const MEMBER_SELECTORS: readonly string[] = [".", "?."];

/**
 * Build a chain view without reinterpreting or reordering source. Returns
 * `undefined` when the node is not a chain, contains syntax errors, or has
 * shapes that cannot be represented losslessly.
 */
export function readChainView(
  node: CstNode,
  source: SourceDocument,
): ChainView | undefined {
  if (!CHAIN_NODE_KINDS.has(node.kind) || !isSafe(node)) return undefined;

  const parts = collect(node, source);
  if (!parts || parts.steps.length === 0) return undefined;
  if (!isLossless(node, parts)) return undefined;

  return {
    root: node,
    receiver: parts.receiver,
    steps: parts.steps,
    hasComments: parts.steps.some((step) => step.hasGapComments),
  };
}

function isSafe(node: CstNode): boolean {
  return !node.isError && !node.isMissing && !node.hasError;
}

function collect(node: CstNode, source: SourceDocument): ChainParts | undefined {
  if (!isSafe(node)) return undefined;

  if (node.kind === "member_expression" || node.kind === "subscript_expression") {
    return collectAccess(node, source);
  }

  if (node.kind === "call_expression") {
    const callee = node.field("function");
    const args = node.field("arguments");
    if (!callee || !args || !isSafe(callee) || !isSafe(args)) return undefined;

    if (callee.kind === "member_expression" || callee.kind === "subscript_expression") {
      const inner = collectAccess(callee, source);
      if (!inner || inner.steps.length === 0) return undefined;
      const last = inner.steps[inner.steps.length - 1]!;
      const callStep = makeStep(
        "call",
        node,
        last.span.startUtf16,
        last.span.startPosition,
        node.span.endUtf16,
        node.span.endPosition,
        source,
        last.gap,
        last.selector,
        last.hasGapComments,
        { property: last.property, index: last.index, arguments: args },
      );
      return {
        receiver: inner.receiver,
        steps: [...inner.steps.slice(0, -1), callStep],
      };
    }

    if (callee.kind === "call_expression") {
      const inner = collect(callee, source);
      if (!inner) return undefined;
      const step = makeStepFromPosition(
        "call",
        node,
        args.span.startUtf16,
        args.span.startPosition,
        node.span.endUtf16,
        node.span.endPosition,
        source,
        inner,
        "(",
        { arguments: args },
      );
      return step ? { receiver: inner.receiver, steps: [...inner.steps, step] } : undefined;
    }

    return { receiver: node, steps: [] };
  }

  return { receiver: node, steps: [] };
}

function collectAccess(
  node: CstNode,
  source: SourceDocument,
): ChainParts | undefined {
  if (!isSafe(node)) return undefined;

  const isMember = node.kind === "member_expression";
  const target = node.field(isMember ? "property" : "index");
  const object = node.field("object");
  if (!target || !object || !isSafe(target) || !isSafe(object)) return undefined;

  // For subscripts, "?." is a separate token before "["; choose the earliest
  // selector token so optional chaining stays inside the step's own text.
  const selector = findSelector(
    node,
    isMember ? MEMBER_SELECTORS : ["[", "?."],
    target.span.startUtf16,
  );
  if (!selector) return undefined;

  const inner = CHAIN_NODE_KINDS.has(object.kind)
    ? collect(object, source)
    : { receiver: object, steps: [] as readonly ChainStep[] };
  if (!inner) return undefined;

  const step = makeStepFromPosition(
    isMember ? "member" : "subscript",
    node,
    selector.span.startUtf16,
    selector.span.startPosition,
    node.span.endUtf16,
    node.span.endPosition,
    source,
    inner,
    selector.text,
    isMember ? { property: target } : { index: target },
  );
  return step ? { receiver: inner.receiver, steps: [...inner.steps, step] } : undefined;
}

function makeStepFromPosition(
  kind: ChainStepKind,
  node: CstNode,
  startUtf16: number,
  startPosition: CstNode["span"]["startPosition"],
  endUtf16: number,
  endPosition: CstNode["span"]["endPosition"],
  source: SourceDocument,
  inner: ChainParts,
  selector: string,
  fields: Pick<ChainStep, "property" | "index" | "arguments">,
): ChainStep | undefined {
  const previousEnd = inner.steps.length
    ? inner.steps[inner.steps.length - 1]!.span.endUtf16
    : inner.receiver.span.endUtf16;
  if (startUtf16 < previousEnd) return undefined;

  const gap = source.slice(previousEnd, startUtf16);
  const hasGapComments = node
    .children()
    .some(
      (child) =>
        child.kind === "comment" &&
        child.span.startUtf16 >= previousEnd &&
        child.span.endUtf16 <= startUtf16,
    );

  return makeStep(
    kind,
    node,
    startUtf16,
    startPosition,
    endUtf16,
    endPosition,
    source,
    gap,
    selector,
    hasGapComments,
    fields,
  );
}

function makeStep(
  kind: ChainStepKind,
  node: CstNode,
  startUtf16: number,
  startPosition: CstNode["span"]["startPosition"],
  endUtf16: number,
  endPosition: CstNode["span"]["endPosition"],
  source: SourceDocument,
  gap: string,
  selector: string,
  hasGapComments: boolean,
  fields: Pick<ChainStep, "property" | "index" | "arguments">,
): ChainStep {
  return {
    kind,
    node,
    span: { startUtf16, endUtf16, startPosition, endPosition },
    text: source.slice(startUtf16, endUtf16),
    gap,
    selector,
    ...fields,
    hasGapComments,
  };
}

function findSelector(
  node: CstNode,
  candidates: readonly string[],
  beforeUtf16: number,
): CstNode | undefined {
  let found: CstNode | undefined;
  for (const child of node.children()) {
    if (child.named || !candidates.includes(child.text)) continue;
    if (child.span.endUtf16 > beforeUtf16) continue;
    if (!found || child.span.startUtf16 < found.span.startUtf16) found = child;
  }
  return found;
}

function isLossless(root: CstNode, parts: ChainParts): boolean {
  if (parts.receiver.span.startUtf16 !== root.span.startUtf16) return false;

  let previousEnd = parts.receiver.span.endUtf16;
  for (const step of parts.steps) {
    if (step.span.startUtf16 < previousEnd) return false;
    previousEnd = step.span.endUtf16;
  }
  return previousEnd === root.span.endUtf16;
}

export const chainExpressionRule: FormatRule = (node, context) => {
  const view = readChainView(node, context.source);
  if (!view || view.hasComments) return fallbackRule(node, context);
  return formatChainView(view, context);
};

function fallbackRule(node: CstNode, context: RuleContext): Doc {
  switch (node.kind) {
    case "call_expression":
      return callExpressionRule(node, context);
    case "member_expression":
      return memberExpressionRule(node, context);
    case "subscript_expression":
      return subscriptExpressionRule(node, context);
    default:
      return verbatim(node.text);
  }
}

function formatChainView(view: ChainView, context: RuleContext): Doc {
  const preserveBreaks =
    context.config.chainStyle === "preserve" &&
    view.steps.some((step) => /[\r\n]/.test(step.gap));

  const receiverDoc = formatNode(view.receiver, context);
  const stepsDoc = concat(
    ...view.steps.map((step) =>
      concat(softline, formatChainStep(step, context)),
    ),
  );

  return group(concat(receiverDoc, indent(stepsDoc)), {
    breakParent: preserveBreaks,
  });
}

function formatChainStep(step: ChainStep, context: RuleContext): Doc {
  const source = context.source;

  if (step.kind === "call") {
    const args = step.arguments;
    if (!args) return text(step.text);

    if (step.property) {
      return concat(
        text(source.slice(step.span.startUtf16, step.property.span.startUtf16)),
        formatNode(step.property, context),
        text(source.slice(step.property.span.endUtf16, args.span.startUtf16)),
        formatNode(args, context),
      );
    }

    if (step.index) {
      return concat(
        text(source.slice(step.span.startUtf16, step.index.span.startUtf16)),
        formatNode(step.index, context),
        text(source.slice(step.index.span.endUtf16, args.span.startUtf16)),
        formatNode(args, context),
      );
    }

    return concat(
      text(source.slice(step.span.startUtf16, args.span.startUtf16)),
      formatNode(args, context),
    );
  }

  if (step.kind === "member") {
    const property = step.property;
    if (!property) return text(step.text);
    return concat(
      text(source.slice(step.span.startUtf16, property.span.startUtf16)),
      formatNode(property, context),
    );
  }

  const index = step.index;
  if (!index) return text(step.text);
  return concat(
    text(source.slice(step.span.startUtf16, index.span.startUtf16)),
    formatNode(index, context),
    text(source.slice(index.span.endUtf16, step.span.endUtf16)),
  );
}


