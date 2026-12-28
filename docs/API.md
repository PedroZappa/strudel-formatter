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

## Narrow-edit contract for range formatting

`formatRange` selects the safe region through the internal helper `smallestSafeEnclosingRegion(cst, source, range, protectedRanges)`. Its result shape is:

```ts
export interface SafeRegion {
  readonly node: CstNode;      // selected CST node (internal type)
  readonly startUtf16: number; // node.span.startUtf16, inclusive
  readonly endUtf16: number;   // node.span.endUtf16, exclusive
  readonly expanded: boolean;  // true when the node span exceeds the request
}
```

The helper returns `undefined` when the range partially intersects protected content (strings, template strings, comments) or a syntax error/missing node, when the selected node is itself protected or error-bearing, or when a non-whole-document range reaches the CST root. `expanded` reports whether the selected node had to grow beyond the requested range. An exact whole-document range uses the full-document formatting path instead of selecting the root.

`formatRange` replaces only `source.slice(startUtf16, endUtf16)` with the formatted region; every UTF-16 code unit before `startUtf16` and from `endUtf16` onward is unchanged. On `RANGE_NOT_SAFE` or `strict` refusal, `formatted === source`. `FormatResult` is unchanged and does not carry the region span.

An LSP consumer can build a narrow `TextEdit` without changing the public formatter API: take the longest common UTF-16 prefix and suffix of `source` and `result.formatted`, move either boundary outward when it would split a surrogate pair, and convert `[startUtf16, endUtf16]` with `offsetToPosition` from `strudel-formatter/lsp`. That replacement span is always contained within `[region.startUtf16, region.endUtf16]`, and applying the edit to `source` yields exactly `result.formatted`. `fullDocumentEdit` remains available and unchanged for whole-document requests. See [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md).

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
