import { concat, text, verbatim } from "../layout/builders";
import { preserveMiniNotationContent } from "../strudel/mini-notation";
import { printDoc } from "../layout/printer";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const stringRule: FormatRule = (node, context) =>
  verbatim(convertStringQuotes(preserveMiniNotationContent(node.text), context));

export const templateStringRule: FormatRule = (node, context) => {
  const children = node.children();
  if (children.length === 0) return verbatim(node.text);

  let result = "";
  let cursor = node.span.startUtf16;
  for (const child of children) {
    if (child.span.startUtf16 > cursor) {
      result += context.source.slice(cursor, child.span.startUtf16);
    }

    if (child.kind === "template_substitution") {
      const expression = child.field("expression");
      const rendered = expression
        ? printDoc(formatNode(expression, context), {
            printWidth: context.config.printWidth,
            tabWidth: context.config.tabWidth,
            useTabs: context.config.useTabs,
            endOfLine: "\n",
          })
        : "";
      result += `\${${rendered}}`;
    } else {
      result += child.text;
    }

    cursor = child.span.endUtf16;
  }

  if (cursor < node.span.endUtf16) {
    result += context.source.slice(cursor, node.span.endUtf16);
  }

  return verbatim(result);
};

export const taggedTemplateExpressionRule: FormatRule = (node, context) => {
  const tag = node.field("tag");
  const template = node.field("template");
  return concat(
    tag ? formatNode(tag, context) : text(""),
    template ? formatNode(template, context) : text(""),
  );
};

export const templateSubstitutionRule: FormatRule = (node, context) => {
  const expression = node.field("expression");
  const rendered = expression
    ? printDoc(formatNode(expression, context), {
        printWidth: context.config.printWidth,
        tabWidth: context.config.tabWidth,
        useTabs: context.config.useTabs,
        endOfLine: "\n",
      })
    : "";
  return text(`\${${rendered}}`);
};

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
