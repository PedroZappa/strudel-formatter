import { concat, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const callExpressionRule: FormatRule = (node, context) => {
  const callee = node.field("function");
  const args = node.field("arguments");
  if (args) {
    return concat(
      callee ? formatNode(callee, context) : text(""),
      formatNode(args, context),
    );
  }
  return callee ? formatNode(callee, context) : text("");
};

export const argumentsRule: FormatRule = (node, context) => {
  const elements = node.fieldAll("argument");
  if (elements.length === 0) return text("()");
  return concat(
    text("("),
    ...elements.map((element, index) =>
      index === 0
        ? formatNode(element, context)
        : concat(text(", "), formatNode(element, context)),
    ),
    text(")"),
  );
};

export const formalParametersRule: FormatRule = (node, context) => {
  const parameters = node.fieldAll("parameter");
  if (parameters.length === 0) return text("()");
  return concat(
    text("("),
    ...parameters.map((parameter, index) =>
      index === 0
        ? formatNode(parameter, context)
        : concat(text(", "), formatNode(parameter, context)),
    ),
    text(")"),
  );
};
