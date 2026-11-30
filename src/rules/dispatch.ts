import { verbatim } from "../layout/builders";
import type { Doc } from "../layout/doc";
import type { CstNode } from "../parser/cst-types";
import { noopRule } from "./noop";
import type { FormatRule, RuleContext, RuleDispatch } from "./types";

export const KNOWN_NAMED_NODE_KINDS: readonly string[] = Object.freeze([
  "arguments",
  "array",
  "array_pattern",
  "arrow_function",
  "assignment_expression",
  "assignment_pattern",
  "await_expression",
  "binary_expression",
  "block",
  "call_expression",
  "comment",
  "computed_property_name",
  "conditional_expression",
  "export_declaration",
  "expression_statement",
  "formal_parameters",
  "function_declaration",
  "identifier",
  "import_declaration",
  "import_specifier",
  "labeled_statement",
  "member_expression",
  "named_imports",
  "new_expression",
  "number",
  "object",
  "pair",
  "parenthesized_expression",
  "return_statement",
  "source_file",
  "spread_element",
  "string",
  "subscript_expression",
  "tagged_template_expression",
  "template_string",
  "template_substitution",
  "try_statement",
  "unary_expression",
  "variable_declaration",
  "variable_declarator",
]);

export function createRuleDispatch(
  rules: ReadonlyMap<string, FormatRule>,
): RuleDispatch {
  return {
    ruleFor(node: CstNode): FormatRule | undefined {
      return rules.get(node.kind);
    },
  };
}

export function createBootstrapDispatch(): RuleDispatch {
  return createRuleDispatch(
    new Map(KNOWN_NAMED_NODE_KINDS.map((kind) => [kind, noopRule])),
  );
}

export function formatNode(
  node: CstNode,
  context: RuleContext,
  dispatch: RuleDispatch,
): Doc {
  const rule = dispatch.ruleFor(node);
  if (rule) return rule(node, context);

  context.diagnostics.add({
    code: "UNSUPPORTED_SYNTAX",
    severity: "warning",
    message: `Unsupported syntax node (${node.kind}) was preserved verbatim`,
    startUtf16: node.span.startUtf16,
    endUtf16: node.span.endUtf16,
  });

  return verbatim(node.text);
}
