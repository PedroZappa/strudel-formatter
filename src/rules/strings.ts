import { concat, text, verbatim } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const stringRule: FormatRule = (node, context) =>
  verbatim(convertStringQuotes(node.text, context));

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

function convertStringQuotes(raw: string, context: RuleContext): string {
  if (context.config.quoteStyle === "preserve" || raw.length < 2) return raw;

  const currentQuote = raw[0]!;
  if (currentQuote !== "'" && currentQuote !== '"') return raw;
  if (raw[raw.length - 1] !== currentQuote) return raw;

  const targetQuote =
    context.config.quoteStyle === "single" ? "'" : '"';
  if (currentQuote === targetQuote) return raw;

  const content = raw.slice(1, -1);
  if (content.includes(targetQuote) || /[\r\n]/.test(content)) return raw;

  return `${targetQuote}${content}${targetQuote}`;
}
