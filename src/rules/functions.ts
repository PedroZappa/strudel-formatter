import { concat, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const functionDeclarationRule: FormatRule = (node, context) => {
  const name = node.field("name");
  const parameters = node.field("parameters");
  const body = node.field("body");
  return concat(
    text("function "),
    name ? formatNode(name, context) : text(""),
    parameters ? formatNode(parameters, context) : text("()"),
    text(" "),
    body ? formatNode(body, context) : text("{}"),
  );
};

export const tryStatementRule: FormatRule = (node, context) => {
  const body = node.field("body");
  const parameter = node.field("parameter");
  const handler = node.field("handler");
  let result = concat(text("try "), body ? formatNode(body, context) : text("{}"));
  if (handler) {
    if (parameter) {
      result = concat(result, text(" catch ("), formatNode(parameter, context), text(") "), formatNode(handler, context));
    } else {
      result = concat(result, text(" catch "), formatNode(handler, context));
    }
  }
  return result;
};
