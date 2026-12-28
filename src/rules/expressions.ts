import { concat, text } from "../layout/builders";
import type { Doc } from "../layout/doc";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const binaryExpressionRule: FormatRule = (node, context) => {
  const left = node.field("left");
  const right = node.field("right");
  const operator =
    node.field("operator") ??
    node.children().find((child) => child !== left && child !== right) ??
    undefined;
  return concat(
    left ? formatNode(left, context) : text(""),
    text(` ${operator?.text ?? ""} `),
    right ? formatNode(right, context) : text(""),
  );
};

export const assignmentExpressionRule: FormatRule = (node, context) => {
  const left = node.field("left");
  const right = node.field("right");
  const operator = node.field("operator")?.text ?? "=";
  return concat(
    left ? formatNode(left, context) : text(""),
    text(` ${operator} `),
    right ? formatNode(right, context) : text(""),
  );
};

export const unaryExpressionRule: FormatRule = (node, context) => {
  const argument = node.field("argument");
  const operator = node.field("operator");
  const operatorText = operator?.text ?? "";
  const keyword = /^(typeof|void|delete|await)$/.test(operatorText);
  const separator = keyword ? " " : "";
  const argumentDoc = argument ? formatNode(argument, context) : text("");

  if (operator && argument && operator.span.startUtf16 < argument.span.startUtf16) {
    return concat(text(`${operatorText}${separator}`), argumentDoc);
  }
  return concat(argumentDoc, text(operatorText));
};

export const conditionalExpressionRule: FormatRule = (node, context) => {
  const condition = node.field("condition");
  const consequence = node.field("consequence");
  const alternative = node.field("alternative");
  return concat(
    condition ? formatNode(condition, context) : text(""),
    text(" ? "),
    consequence ? formatNode(consequence, context) : text(""),
    text(" : "),
    alternative ? formatNode(alternative, context) : text(""),
  );
};

export const arrowFunctionRule: FormatRule = (node, context) => {
  const parameters = node.field("parameters");
  const body = node.field("body");

  let parametersDoc = parameters ? formatNode(parameters, context) : text("");
  if (parameters?.kind === "identifier") {
    if (context.config.arrowParens === "always") {
      parametersDoc = concat(text("("), parametersDoc, text(")"));
    }
  } else if (
    parameters?.kind === "formal_parameters" &&
    context.config.arrowParens === "avoid"
  ) {
    const declared = parameters.fieldAll("parameter");
    if (declared.length === 1 && declared[0]!.kind === "identifier") {
      parametersDoc = formatNode(declared[0]!, context);
    }
  }

  return concat(
    parametersDoc,
    text(" => "),
    body ? formatNode(body, context) : text(""),
  );
};

export const parenthesizedExpressionRule: FormatRule = (node, context) => {
  const expression = node.field("expression");
  return concat(
    text("("),
    expression ? formatNode(expression, context) : text(""),
    text(")"),
  );
};

export const awaitExpressionRule: FormatRule = (node, context) => {
  const argument = node.field("argument");
  return concat(text("await "), argument ? formatNode(argument, context) : text(""));
};

export const memberExpressionRule: FormatRule = (node, context) => {
  const object = node.field("object");
  const property = node.field("property");
  const optional = node
    .children()
    .some((child) => !child.named && child.text === "?.");
  return concat(
    object ? formatNode(object, context) : text(""),
    text(optional ? "?." : "."),
    property ? formatNode(property, context) : text(""),
  );
};

export const subscriptExpressionRule: FormatRule = (node, context) => {
  const object = node.field("object");
  const index = node.field("index");
  const optional = node
    .children()
    .some((child) => !child.named && child.text === "?.");
  return concat(
    object ? formatNode(object, context) : text(""),
    optional ? text("?.") : text(""),
    text("["),
    index ? formatNode(index, context) : text(""),
    text("]"),
  );
};

export const newExpressionRule: FormatRule = (node, context) => {
  const constructor = node.field("constructor");
  const args = node.field("arguments");
  if (args) {
    return concat(
      text("new "),
      constructor ? formatNode(constructor, context) : text(""),
      text(" "),
      formatNode(args, context),
    );
  }
  return concat(text("new "), constructor ? formatNode(constructor, context) : text(""));
};
