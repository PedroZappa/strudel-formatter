import type { PartialFormatConfig } from "../config/schema";

export interface Formatter {
  format(source: string, options?: PartialFormatConfig): FormatResult;
  formatRange(
    source: string,
    range: SourceRange,
    options?: PartialFormatConfig,
  ): FormatResult;
  check(source: string, options?: PartialFormatConfig): FormatCheckResult;
}

export interface SourceRange {
  readonly startUtf16: number;
  readonly endUtf16: number;
}

export interface FormatResult {
  readonly formatted: string;
  readonly changed: boolean;
  readonly diagnostics: readonly FormatDiagnostic[];
  readonly metadata: FormatMetadata;
}

export interface FormatCheckResult {
  readonly formatted: string;
  readonly changed: boolean;
  readonly diagnostics: readonly FormatDiagnostic[];
  readonly metadata: FormatMetadata;
}

export interface FormatMetadata {
  readonly parserErrors: number;
  readonly partial: boolean;
  readonly durationMs?: number;
  readonly parserVersion?: string;
  readonly formatterVersion?: string;
}

export type DiagnosticSeverity = "info" | "warning" | "error";

export type DiagnosticCode =
  | "SYNTAX_ERROR"
  | "MISSING_SYNTAX"
  | "UNSAFE_REGION_PRESERVED"
  | "UNSUPPORTED_SYNTAX"
  | "INVALID_IGNORE_DIRECTIVE"
  | "RANGE_NOT_SAFE"
  | "INVALID_CONFIG"
  | "INTERNAL_ERROR";

export interface FormatDiagnostic {
  readonly code: DiagnosticCode;
  readonly severity: DiagnosticSeverity;
  readonly message: string;
  readonly startUtf16?: number;
  readonly endUtf16?: number;
}
