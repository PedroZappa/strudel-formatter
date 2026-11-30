import { concat, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const importDeclarationRule: FormatRule = (node, context) => {
  const source = node.field("source");
  const specifiers = node.field("specifiers");
  const trailing = node
    .children()
    .filter((child) => !child.named && child.text !== "import" && child.text !== "from")
    .map((child) => child.text)
    .join("");
  return concat(
    text("import "),
    specifiers ? formatNode(specifiers, context) : text(""),
    text(" from "),
    source ? formatNode(source, context) : text(""),
    text(trailing),
  );
};

export const namedImportsRule: FormatRule = (node, context) => {
  const specifiers = node.children().filter((child) => child.named);
  const spacing = context.config.bracketSpacing ? " " : "";
  return concat(
    text(`{${spacing}`),
    ...specifiers.map((specifier, index) =>
      index === 0
        ? formatNode(specifier, context)
        : concat(text(", "), formatNode(specifier, context)),
    ),
    text(`${spacing}}`),
  );
};

export const importSpecifierRule: FormatRule = (node, context) => {
  const name = node.field("name");
  const alias = node.field("alias");
  if (alias) {
    return concat(
      name ? formatNode(name, context) : text(""),
      text(" as "),
      formatNode(alias, context),
    );
  }
  return name ? formatNode(name, context) : text("");
};

export const exportDeclarationRule: FormatRule = (node, context) => {
  const declaration = node.field("declaration");
  const value = node.field("value");
  const prefix = node.children().find((child) => !child.named)?.text === "export"
    ? "export"
    : "export";
  const defaultKeyword = node.text.includes("default") ? " default" : "";
  if (declaration) {
    return concat(text(`${prefix}${defaultKeyword} `), formatNode(declaration, context));
  }
  if (value) {
    return concat(text(`${prefix}${defaultKeyword} `), formatNode(value, context));
  }
  return text(prefix);
};
