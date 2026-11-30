import {
  concat,
  group,
  hardline,
  ifBreak,
  indent,
  text,
} from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const arrayRule: FormatRule = (node, context) => {
  const elements = node.fieldAll("element");
  if (elements.length === 0) return text("[]");

  const hasComments = node
    .children()
    .some((child) => child.named && child.kind === "comment");
  if (hasComments) return text(node.text);

  const trailingComma =
    context.config.trailingComma === "all" ? "," : "";

  const spacing = context.config.bracketSpacing ? " " : "";

  return concat(
    text("["),
    group(
      concat(
        ifBreak(
          concat(
            hardline,
            indent(
              concat(
                ...elements.map((element, index) =>
                  index === 0
                    ? formatNode(element, context)
                    : concat(text(","), hardline, formatNode(element, context)),
                ),
                trailingComma ? text(",") : text(""),
              ),
            ),
            hardline,
          ),
          concat(text(spacing), ...elements.map((element, index) =>
            index === 0
              ? formatNode(element, context)
              : concat(text(", "), formatNode(element, context)),
          ), text(spacing)),
        ),
      ),
    ),
    text("]"),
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
