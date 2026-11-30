import { concat, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const arrayRule: FormatRule = (node, context) => {
  const elements = node.fieldAll("element");
  if (elements.length === 0) return text("[]");

  const spacing = context.config.bracketSpacing ? " " : "";
  return concat(
    text(`[${spacing}`),
    ...elements.map((element, index) =>
      index === 0
        ? formatNode(element, context)
        : concat(text(", "), formatNode(element, context)),
    ),
    text(`${spacing}]`),
  );
};

export const arrayPatternRule: FormatRule = (node, context) => {
  const elements = node.fieldAll("element");
  if (elements.length === 0) return text("[]");
  return concat(
    text("["),
    ...elements.map((element, index) =>
      index === 0
        ? formatNode(element, context)
        : concat(text(", "), formatNode(element, context)),
    ),
    text("]"),
  );
};
