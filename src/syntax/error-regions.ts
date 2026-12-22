import type { FormatDiagnostic } from "../api/types";
import type { CstView } from "../parser/cst-types";
import { isMiniNotationNode } from "../parser/cst-view";
import type { ProtectedRegion } from "./protected-ranges";

export interface SyntaxAnalysis {
  readonly regions: readonly ProtectedRegion[];
  readonly diagnostics: readonly FormatDiagnostic[];
  readonly parserErrors: number;
  readonly hasErrors: boolean;
}

export function analyzeSyntaxErrors(view: CstView): SyntaxAnalysis {
  // Tree-sitter propagates error/missing flags to ancestors. A clean root
  // therefore means no node in the tree needs error-region handling.
  if (!view.root.hasError) {
    return { regions: [], diagnostics: [], parserErrors: 0, hasErrors: false };
  }

  const regions: ProtectedRegion[] = [];
  const diagnostics: FormatDiagnostic[] = [];

  for (const node of view.nodes()) {
    // Mini-notation subtrees live inside protected string/template content;
    // their ERROR/MISSING nodes are literal text, not syntax errors.
    if (isMiniNotationNode(node)) continue;

    if (node.isError) {
      regions.push({
        span: node.span,
        reason: "syntax-error",
        originalText: node.text,
      });
      diagnostics.push({
        code: "SYNTAX_ERROR",
        severity: "error",
        message: `Unexpected syntax node (${node.kind})`,
        startUtf16: node.span.startUtf16,
        endUtf16: node.span.endUtf16,
      });
      continue;
    }

    if (node.isMissing) {
      regions.push({
        span: node.span,
        reason: "missing-syntax",
        originalText: node.text,
      });
      diagnostics.push({
        code: "MISSING_SYNTAX",
        severity: "error",
        message: `Missing syntax (${node.kind})`,
        startUtf16: node.span.startUtf16,
        endUtf16: node.span.endUtf16,
      });
    }
  }

  if (view.root.hasError && regions.length === 0) {
    regions.push({
      span: view.root.span,
      reason: "syntax-error",
      originalText: view.root.text,
    });
    diagnostics.push({
      code: "SYNTAX_ERROR",
      severity: "error",
      message: "Source contains an unrecoverable syntax error",
      startUtf16: view.root.span.startUtf16,
      endUtf16: view.root.span.endUtf16,
    });
  }

  return {
    regions,
    diagnostics,
    parserErrors: regions.length,
    hasErrors: view.root.hasError || regions.length > 0,
  };
}
