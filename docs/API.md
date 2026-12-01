# Public API

**Status:** Frozen at Phase 0 on 2026-11-30. Refined during Phase 1 by an explicit decision allowing partial nested configuration objects; see [`ADR-009`](DECISIONS.md).

The public API must work without LSP, editor processes, filesystem access, or Strudel runtime execution.

## Entry points

```ts
export interface Formatter {
  format(source: string, options?: PartialFormatConfig): FormatResult;
  formatRange(
    source: string,
    range: SourceRange,
    options?: PartialFormatConfig
  ): FormatResult;
  check(source: string, options?: PartialFormatConfig): FormatCheckResult;
}

export function createFormatter(options?: PartialFormatConfig): Formatter;

export type PartialFormatConfig = Partial<
  Omit<FormatConfig, "blankLines" | "miniNotation">
> & {
  blankLines?: Partial<FormatConfig["blankLines"]>;
  miniNotation?: Partial<FormatConfig["miniNotation"]>;
};
```

`Partial<FormatConfig>` values remain assignable to `PartialFormatConfig`. Nested objects may contain only the fields being overridden. `createFormatter` pre-validates and stores defaults. Per-call options override instance options after validation.

## Source ranges

The public API uses UTF-16 code-unit offsets because `source` is a JavaScript string:

```ts
export interface SourceRange {
  readonly startUtf16: number;
  readonly endUtf16: number;
}
```

The pinned `node-tree-sitter@0.25.1` binding also uses UTF-16 code-unit offsets, so the parser adapter and public API share one offset model. LSP line/character ranges are converted at the LSP boundary and are not part of the core API. See [`ADR-008`](DECISIONS.md).

## Result types

```ts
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
```

`durationMs` is metadata only. No formatting decision may depend on timing.

## Diagnostics

```ts
export type DiagnosticSeverity = "info" | "warning" | "error";

export type DiagnosticCode =
  | "SYNTAX_ERROR"
  | "MISSING_SYNTAX"
  | "UNSAFE_REGION_PRESERVED"
  | "UNSUPPORTED_SYNTAX"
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
```

Diagnostics are stable and machine-readable. Messages are for humans and may evolve; consumers must branch on `code`, not message text.

## Error behavior

| Situation | Behavior |
|---|---|
| Valid source | Return successful `FormatResult`. |
| Recoverable syntax errors | Format safe regions, preserve unsafe regions, report diagnostics, set `partial` when applicable. |
| `strict` policy with unsafe errors | Return unchanged source with an error diagnostic; do not throw. |
| Invalid configuration | Throw `FormatterConfigError` before parsing. |
| Internal formatter failure | Throw `FormatterInternalError`; do not return corrupted output. |
| Parser package/runtime failure | Throw `FormatterParserError` with the underlying cause. |
| Range cannot be formatted safely | Return unchanged source with `RANGE_NOT_SAFE`, or throw only for an invalid range. |

```ts
export class FormatterConfigError extends Error {}
export class FormatterInternalError extends Error {}
export class FormatterParserError extends Error {}
```

Never swallow exceptions. Parse errors are data; implementation failures are exceptions.

Phase 4 implements range formatting through `formatRange`: it selects the smallest safe enclosing syntax region, formats it with the same engine as full-document formatting, and returns `RANGE_NOT_SAFE` when no safe region exists. Profile presets are applied during config resolution. See [`ADR-009`](DECISIONS.md) and [`ADR-013`](DECISIONS.md).

## Idempotency and determinism

For all supported inputs and configurations:

```ts
format(source) === format(format(source))
```

Given identical source, configuration, parser version, and formatter version, output and diagnostics must be identical. No rule may use randomness, wall-clock state, filesystem state, editor state, or semantic-analysis timing.

## Examples

```ts
import { createFormatter } from "strudel-formatter";

const formatter = createFormatter({ printWidth: 100 });
const result = formatter.format('$: note("c3 e3 g3").gain(0.7)');

if (result.changed) {
  console.log(result.formatted);
}

for (const diagnostic of result.diagnostics) {
  console.warn(diagnostic.code, diagnostic.message);
}
```

```ts
const result = formatter.formatRange(source, {
  startUtf16: 40,
  endUtf16: 120,
});
```

Range formatting formats the smallest safe enclosing syntax region and leaves unrelated source outside that region unchanged.
