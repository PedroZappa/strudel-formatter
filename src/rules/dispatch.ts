import { verbatim } from "../layout/builders";
import type { Doc } from "../layout/doc";
import type { CstNode } from "../parser/cst-types";
import { noopRule } from "./noop";
import type { FormatRule, RuleContext, RuleDispatch } from "./types";
import {
  arrayPatternRule,
  arrayRule,
} from "./arrays";
import { commentRule } from "./comments";
import {
  argumentsRule,
  callExpressionRule,
  formalParametersRule,
} from "./calls";
import { chainExpressionRule } from "./chains";
import {
  computedPropertyNameRule,
  objectRule,
  pairRule,
} from "./objects";
import {
  assignmentExpressionRule,
  awaitExpressionRule,
  binaryExpressionRule,
  conditionalExpressionRule,
  memberExpressionRule,
  newExpressionRule,
  parenthesizedExpressionRule,
  subscriptExpressionRule,
  unaryExpressionRule,
  arrowFunctionRule,
} from "./expressions";
import { sourceFileRule } from "./program";
import { blockRule } from "./blocks";
import { functionDeclarationRule, tryStatementRule } from "./functions";
import {
  exportDeclarationRule,
  importDeclarationRule,
  importSpecifierRule,
  namedImportsRule,
} from "./imports";
import {
  expressionStatementRule,
  labeledStatementRule,
  returnStatementRule,
  variableDeclarationRule,
  variableDeclaratorRule,
} from "./statements";
import {
  stringRule,
  taggedTemplateExpressionRule,
  templateStringRule,
  templateSubstitutionRule,
} from "./strings";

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
  const rules = new Map<string, FormatRule>([
    ["arguments", argumentsRule],
    ["array", arrayRule],
    ["array_pattern", arrayPatternRule],
    ["arrow_function", arrowFunctionRule],
    ["assignment_expression", assignmentExpressionRule],
    ["await_expression", awaitExpressionRule],
    ["binary_expression", binaryExpressionRule],
    ["block", blockRule],
    ["call_expression", chainExpressionRule],
    ["comment", commentRule],
    ["computed_property_name", computedPropertyNameRule],
    ["conditional_expression", conditionalExpressionRule],
    ["expression_statement", expressionStatementRule],
    ["formal_parameters", formalParametersRule],
    ["function_declaration", functionDeclarationRule],
    ["identifier", noopRule],
    ["labeled_statement", labeledStatementRule],
    ["member_expression", chainExpressionRule],
    ["new_expression", newExpressionRule],
    ["number", noopRule],
    ["object", objectRule],
    ["pair", pairRule],
    ["parenthesized_expression", parenthesizedExpressionRule],
    ["return_statement", returnStatementRule],
    ["source_file", sourceFileRule],
    ["string", stringRule],
    ["subscript_expression", chainExpressionRule],
    ["tagged_template_expression", taggedTemplateExpressionRule],
    ["template_string", templateStringRule],
    ["template_substitution", templateSubstitutionRule],
    ["try_statement", tryStatementRule],
    ["unary_expression", unaryExpressionRule],
    ["export_declaration", exportDeclarationRule],
    ["import_declaration", importDeclarationRule],
    ["import_specifier", importSpecifierRule],
    ["named_imports", namedImportsRule],
    ["variable_declaration", variableDeclarationRule],
    ["variable_declarator", variableDeclaratorRule],
  ]);

  for (const kind of KNOWN_NAMED_NODE_KINDS) {
    if (!rules.has(kind)) rules.set(kind, noopRule);
  }

  return createRuleDispatch(rules);
}

const COMMENT_AWARE_NODE_KINDS: ReadonlySet<string> = new Set([
  "arguments",
  "array",
  "block",
  "comment",
  "object",
  "source_file",
]);

export function formatNode(
  node: CstNode,
  context: RuleContext,
  dispatch: RuleDispatch = DEFAULT_RULE_DISPATCH,
): Doc {
  if (node.isError || node.isMissing) {
    return verbatim(node.text);
  }

  if (node.hasError && context.config.errorPolicy !== "best-effort") {
    return verbatim(node.text);
  }

  const bestEffortContainers: ReadonlySet<string> = new Set([
    "source_file",
    "array",
    "array_pattern",
    "object",
    "pair",
    "arguments",
    "formal_parameters",
    "block",
    "call_expression",
    "member_expression",
    "subscript_expression",
    "expression_statement",
    "variable_declaration",
    "variable_declarator",
    "parenthesized_expression",
  ]);

  if (
    node.hasError &&
    context.config.errorPolicy === "best-effort" &&
    !bestEffortContainers.has(node.kind)
  ) {
    return verbatim(node.text);
  }

  if (
    context.comments.size > 0 &&
    !COMMENT_AWARE_NODE_KINDS.has(node.kind) &&
    node.children().some((child) => child.kind === "comment")
  ) {
    return verbatim(node.text);
  }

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


export const DEFAULT_RULE_DISPATCH: RuleDispatch = createBootstrapDispatch();
