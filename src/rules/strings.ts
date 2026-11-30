import { concat, text, verbatim } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const stringRule: FormatRule = (node) => verbatim(node.text);

export const templateStringRule: FormatRule = (node) => verbatim(node.text);

export const taggedTemplateExpressionRule: FormatRule = (node, context) => {
  const tag = node.field("tag");
  const template = node.field("template");
  return concat(
    tag ? formatNode(tag, context) : text(""),
    template ? verbatim(template.text) : text(""),
  );
};

export const templateSubstitutionRule: FormatRule = (node, context) => {
  const expression = node.field("expression");
  return text(`\${${expression ? expressionText(expression, context) : ""}}`);
};

function expressionText(node: CstNode, context: RuleContext): string {
  const doc = formatNode(node, context);
  return doc.type === "text" || doc.type === "verbatim" ? doc.text : "";
}
