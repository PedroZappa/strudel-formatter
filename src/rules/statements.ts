import { concat, text, verbatim } from "../layout/builders";
import type { Doc } from "../layout/doc";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

// With `semi: false`, a statement starting with one of these tokens can be
// parsed as a continuation of the preceding statement instead of a new one.
const ASI_HAZARD_PREFIXES: ReadonlySet<string> = new Set([
  "[",
  "(",
  "`",
  "+",
  "-",
  "/",
]);

export function needsProtectiveSemicolon(
  node: CstNode,
  context: RuleContext,
  hasPreviousStatement: boolean,
): boolean {
  if (context.config.semi || !hasPreviousStatement || node.kind === "comment") {
    return false;
  }
  const first = node.text.trimStart()[0];
  return first !== undefined && ASI_HAZARD_PREFIXES.has(first);
}

// Comment-bearing statements are emitted verbatim, so their own semicolon
// (when present) already survives formatting and must not be added twice.
export function preservesSemicolonVerbatim(node: CstNode): boolean {
  return (
    node.children().some((child) => child.kind === "comment") &&
    node.text.trimEnd().endsWith(";")
  );
}

// The pinned parser has no throw/yield statement nodes: it exposes `throw` or
// `yield` as identifier expressions, sometimes split from their operand.
// Those statements must be preserved rather than reformatted.
const UNPARSED_KEYWORDS: ReadonlySet<string> = new Set(["throw", "yield"]);

function startsWithKeyword(text: string, keyword: string): boolean {
  if (!text.startsWith(keyword)) return false;
  const next = text[keyword.length];
  return next === undefined || !/[A-Za-z0-9_$]/.test(next);
}

export function containsUnparsedKeyword(node: CstNode): boolean {
  const text = node.text.trimStart();
  for (const keyword of UNPARSED_KEYWORDS) {
    if (startsWithKeyword(text, keyword)) return true;
  }
  return false;
}

export function isBareUnparsedKeyword(node: CstNode): boolean {
  return (
    node.kind === "expression_statement" &&
    UNPARSED_KEYWORDS.has(node.text.trim())
  );
}

export function formatStatement(node: CstNode, context: RuleContext): Doc {
  return containsUnparsedKeyword(node)
    ? verbatim(node.text)
    : formatNode(node, context);
}

function statementSemicolon(nodeKind: string, context: RuleContext): string {
  if (!context.config.semi) return "";
  return nodeKind === "variable_declaration" ||
    nodeKind === "expression_statement" ||
    nodeKind === "return_statement" ||
    nodeKind === "import_declaration"
    ? ";"
    : "";
}

export const variableDeclarationRule: FormatRule = (node, context) => {
  const kind = node.field("kind")?.text ?? node.children().find((c) => !c.named)?.text ?? "";
  const declarators = node.fieldAll("declarator");
  return concat(
    text(kind ? `${kind} ` : ""),
    ...declarators.map((declarator, index) =>
      index === 0
        ? formatNode(declarator, context)
        : concat(text(", "), formatNode(declarator, context)),
    ),
    text(statementSemicolon(node.kind, context)),
  );
};

export const variableDeclaratorRule: FormatRule = (node, context) => {
  const name = node.field("name");
  const value = node.field("value");
  if (value) {
    return concat(
      name ? formatNode(name, context) : text(""),
      text(" = "),
      formatNode(value, context),
    );
  }
  return name ? formatNode(name, context) : text("");
};

export const expressionStatementRule: FormatRule = (node, context) => {
  const expression = node.namedChildren()[0];
  if (expression) {
    return concat(
      formatNode(expression, context),
      text(statementSemicolon(node.kind, context)),
    );
  }
  return text(statementSemicolon(node.kind, context));
};

export const returnStatementRule: FormatRule = (node, context) => {
  const value = node.field("value");
  if (value) {
    return concat(
      text("return "),
      formatNode(value, context),
      text(statementSemicolon(node.kind, context)),
    );
  }
  return concat(text("return"), text(statementSemicolon(node.kind, context)));
};

export const labeledStatementRule: FormatRule = (node, context) => {
  const label = node.field("label");
  const body = node.field("body");
  return concat(
    label ? formatNode(label, context) : text(""),
    text(": "),
    body ? formatNode(body, context) : text(""),
  );
};
