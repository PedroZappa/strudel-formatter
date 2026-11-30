import { concat, text } from "../layout/builders";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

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
