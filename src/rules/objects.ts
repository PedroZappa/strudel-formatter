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

export const objectRule: FormatRule = (node, context) => {
  const pairs = node.children().filter((child) => child.named && child.kind !== "comment");
  if (pairs.length === 0) return text("{}");

  const hasComments = node
    .children()
    .some((child) => child.named && child.kind === "comment");
  if (hasComments) return text(node.text);

  const docs = pairs.map((pair) => formatNode(pair, context));
  const trailingComma =
    context.config.trailingComma === "all" || context.config.trailingComma === "es5"
      ? ","
      : "";

  const spacing = context.config.bracketSpacing ? " " : "";

  return concat(
    text("{"),
    group(
      concat(
        ifBreak(
          concat(
            hardline,
            indent(concat(...joinDocs(docs, concat(text(","), hardline)), trailingComma ? text(",") : text(""))),
            hardline,
          ),
          concat(text(spacing), ...joinDocs(docs, text(", ")), text(spacing)),
        ),
      ),
    ),
    text("}"),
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
