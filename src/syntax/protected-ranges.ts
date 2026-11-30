import type { SourceSpan } from "../parser/cst-types";

export type ProtectedReason =
  | "string-content"
  | "template-content"
  | "comment"
  | "parentheses"
  | "syntax-error"
  | "missing-syntax"
  | "unsupported-syntax"
  | "ignore-directive";

export interface ProtectedRegion {
  readonly span: SourceSpan;
  readonly reason: ProtectedReason;
  readonly originalText: string;
}
