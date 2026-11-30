import {
  concat,
  group,
  hardline,
  ifBreak,
  indent,
  softline,
  text,
} from "../layout/builders";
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

  const hasComments = node
    .children()
    .some((child) => child.named && child.kind === "comment");
  if (hasComments) return text(node.text);

  const trailingComma = context.config.trailingComma === "all" ? "," : "";

  return concat(
    text("("),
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
          concat(...elements.map((element, index) =>
            index === 0
              ? formatNode(element, context)
              : concat(text(", "), formatNode(element, context)),
          ),)
        ),
      ),
    ),
    text(")"),
  );
};

export const formalParametersRule: FormatRule = (node, context) => {
  const parameters = node.fieldAll("parameter");
  if (parameters.length === 0) return text("()");

  const trailingComma = context.config.trailingComma === "all" ? "," : "";

  return concat(
    text("("),
    group(
      concat(
        ifBreak(
          concat(
            hardline,
            indent(
              concat(
                ...parameters.map((parameter, index) =>
                  index === 0
                    ? formatNode(parameter, context)
                    : concat(text(","), hardline, formatNode(parameter, context)),
                ),
                trailingComma ? text(",") : text(""),
              ),
            ),
            hardline,
          ),
          concat(...parameters.map((parameter, index) =>
            index === 0
              ? formatNode(parameter, context)
              : concat(text(", "), formatNode(parameter, context)),
          )),
        ),
      ),
    ),
    text(")"),
  );
};
