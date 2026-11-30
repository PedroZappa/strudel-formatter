import { concat, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const variableDeclarationRule: FormatRule = (node, context) => {
  const kind = node.field("kind")?.text ?? node.children().find((c) => !c.named)?.text ?? "";
  const declarators = node.fieldAll("declarator");
  const trailing = node
    .children()
    .filter((child) => !child.named && child !== node.field("kind"))
    .map((child) => child.text)
    .join("");
  return concat(
    text(kind ? `${kind} ` : ""),
    ...declarators.map((declarator, index) =>
      index === 0
        ? formatNode(declarator, context)
        : concat(text(", "), formatNode(declarator, context)),
    ),
    text(trailing),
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
  const trailing = node
    .children()
    .filter((child) => !child.named)
    .map((child) => child.text)
    .join("");
  if (expression) {
    return concat(formatNode(expression, context), text(trailing));
  }
  return text(trailing);
};

export const returnStatementRule: FormatRule = (node, context) => {
  const value = node.field("value");
  const trailing = node
    .children()
    .filter((child) => !child.named && child.text !== "return")
    .map((child) => child.text)
    .join("");
  if (value) {
    return concat(text("return "), formatNode(value, context), text(trailing));
  }
  return concat(text("return"), text(trailing));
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
