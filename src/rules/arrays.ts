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
import type { FormatRule } from "./types";

function joinDocs(docs: readonly Doc[], separator: Doc): Doc[] {
  if (docs.length === 0) return [];
  const parts: Doc[] = [docs[0]];
  for (let index = 1; index < docs.length; index += 1) {
    parts.push(separator, docs[index]);
  }
  return parts;
}

export const arrayRule: FormatRule = (node, context) => {
  const elements = node.fieldAll("element");
  if (elements.length === 0) return text("[]");

  const hasComments = node
    .children()
    .some((child) => child.named && child.kind === "comment");
  if (hasComments) return text(node.text);

  const docs = elements.map((element) => formatNode(element, context));
  const trailingComma =
    context.config.trailingComma === "all" ||
    context.config.trailingComma === "es5"
      ? ","
      : "";

  return concat(
    text("["),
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
