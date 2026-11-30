import { concat, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const objectRule: FormatRule = (node, context) => {
  const pairs = node.children().filter((child) => child.named);
  if (pairs.length === 0) return text("{}");

  const spacing = context.config.bracketSpacing ? " " : "";
  return concat(
    text(`{${spacing}`),
    ...pairs.map((pair, index) =>
      index === 0
        ? formatNode(pair, context)
        : concat(text(", "), formatNode(pair, context)),
    ),
    text(`${spacing}}`),
  );
};

export const pairRule: FormatRule = (node, context) => {
  const key = node.field("key");
  const value = node.field("value");
  if (value) {
    return concat(
      key ? formatNode(key, context) : text(""),
      text(": "),
      formatNode(value, context),
    );
  }
  return key ? formatNode(key, context) : text("");
};

export const computedPropertyNameRule: FormatRule = (node, context) => {
  const expression = node.field("expression");
  return concat(text("["), expression ? formatNode(expression, context) : text(""), text("]"));
};
