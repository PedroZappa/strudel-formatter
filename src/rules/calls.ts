import {
  concat,
  group,
  hardline,
  ifBreak,
  indent,
  text,
} from "../layout/builders";
import type { Doc } from "../layout/doc";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

function joinDocs(docs: readonly Doc[], separator: Doc): Doc[] {
  if (docs.length === 0) return [];
  const parts: Doc[] = [docs[0]];
  for (let index = 1; index < docs.length; index += 1) {
    parts.push(separator, docs[index]);
  }
  return parts;
}

function formatSeparatedList(
  open: string,
  close: string,
  docs: readonly Doc[],
  trailingComma: string,
): Doc {
  if (docs.length === 0) return text(`${open}${close}`);

  return concat(
    text(open),
    group(
      concat(
        ifBreak(
          concat(
            hardline,
            indent(concat(...joinDocs(docs, concat(text(","), hardline)), trailingComma ? text(",") : text(""))),
            hardline,
          ),
          concat(...joinDocs(docs, text(", "))),
        ),
      ),
    ),
    text(close),
  );
}

export const callExpressionRule: FormatRule = (node, context) => {
  const callee = node.field("function");
  const args = node.field("arguments");
  const optional = node
    .children()
    .some((child) => !child.named && child.text === "?.");
  if (args) {
    return concat(
      callee ? formatNode(callee, context) : text(""),
      optional ? text("?.") : text(""),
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

  const docs = elements.map((element) => formatNode(element, context));
  const trailingComma = context.config.trailingComma === "all" ? "," : "";
  return formatSeparatedList("(", ")", docs, trailingComma);
};

export const formalParametersRule: FormatRule = (node, context) => {
  const parameters = node.fieldAll("parameter");
  if (parameters.length === 0) return text("()");

  const docs = parameters.map((parameter) => formatNode(parameter, context));
  const trailingComma = context.config.trailingComma === "all" ? "," : "";
  return formatSeparatedList("(", ")", docs, trailingComma);
};
