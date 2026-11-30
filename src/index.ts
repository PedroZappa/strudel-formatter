export { createFormatter } from "./formatter";

export type {
  DiagnosticCode,
  DiagnosticSeverity,
  FormatCheckResult,
  FormatDiagnostic,
  FormatMetadata,
  FormatResult,
  Formatter,
  SourceRange,
} from "./api/types";

export {
  FormatterConfigError,
  FormatterInternalError,
  FormatterParserError,
} from "./api/errors";

export type {
  FormatConfig,
  PartialFormatConfig,
  ResolvedFormatConfig,
} from "./config/schema";
