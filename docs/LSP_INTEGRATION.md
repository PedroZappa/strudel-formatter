# LSP Integration Boundary

The formatter core in `src/` has no LSP dependency. Ownership is split by [ADR-014](DECISIONS.md#adr-014--lsp-server-ownership-and-formatter-boundary):

## This repository owns

- `createFormatter().format(source, options)` and `formatRange(source, range, options)` from `src/index.ts`.
- `lsp/format-adapter.ts`, a dependency-free helper module:
  - `offsetToPosition(source, offset)` and `positionToOffset(source, position)` — bidirectional UTF-16 conversion;
  - `rangeToSourceRange(source, range)` — LSP range to `SourceRange` for `formatRange`;
  - `fullDocumentEdit(source, result)` — a whole-document `LspTextEdit`.
- `tests/lsp/` — adapter-level tests for round-trip conversion, Unicode/CRLF offsets, range mapping, config propagation, and empty/invalid documents. These run under `npm test` and never launch a server.

## The external server owns

[`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server) is the LSP server. It owns stdio transport, capability advertisement, `textDocument/formatting` and `textDocument/rangeFormatting` handlers, editor/workspace/document configuration precedence, current-version checks, cancellation, concurrent requests, and document synchronization. No editor-specific logic belongs in `src/`.

The minimum integration path is:

```text
LSP formatting request (server)
  -> rangeToSourceRange(source, params.range)   // this repo's adapter
  -> formatter.formatRange(source, range, options)
  -> construct LspTextEdit from the result      // server
```

For whole-document requests, the server calls `createFormatter().format(source, options)` and `fullDocumentEdit(source, result)`.

## Current verification status

The published `strudel-lsp-server` `1.1.0` advertises whole-document and range formatting, but its formatting replaces expressions conservatively with indentation-only edits; it does not yet call this formatter. Therefore `SPEC.md` §22 "Standard formatting integration" is **pending external adoption**, not met by this repository alone. M6 sign-off requires a recorded link to external integration evidence before that criterion can be marked complete.

Adapter-level evidence in this repository: `npm test` (tests under `tests/lsp/`) and the conversion helpers above. Protocol-level evidence must be recorded in the external repository.

## Adoption handoff for `strudel-lsp-server`

The formatter repository cannot close the §22 LSP row by itself. The external server must adopt the formatter, then link back to a passing protocol test run or released version.

1. Add `strudel-formatter` at version `0.1.0` as an exact dependency. The package is prepared but not yet published to npm; until it is, use a local file dependency (for example `file:../strudel-formatter`) from a checkout that has been built. The publish itself needs maintainer approval in this repository.
2. In `textDocument/formatting`, call `createFormatter(options).format(document.getText(), options)` and return `fullDocumentEdit(source, result)` from `strudel-formatter/lsp`.
3. In `textDocument/rangeFormatting`, convert the LSP range with `rangeToSourceRange(source, params.range)`, call `formatter.formatRange(source, range, options)`, and return a valid `LspTextEdit`. A whole-document edit built with `fullDocumentEdit` is acceptable initially; narrow it to the safe region only with a verified diff.
4. Use the exported helpers for all conversion: `offsetToPosition`, `positionToOffset`, `rangeToSourceRange`. Do not reimplement UTF-16 conversion in the server.
5. Map LSP client formatting options (`tabSize`, `insertSpaces`) to `tabWidth` and `useTabs`; keep other formatter options at documented defaults unless settings are added deliberately.
6. Advertise `documentFormattingProvider` and `documentRangeFormattingProvider` only when the formatter is available. Document version checks, cancellation, and concurrent requests remain server responsibilities.
7. Catch `FormatterConfigError`, `FormatterParserError`, and `FormatterInternalError`; return no edits and log rather than crashing the server. Formatter diagnostics are informational and must not replace the server's own diagnostics.
8. Add protocol tests in the external repository for whole-document formatting, range formatting, configuration propagation, Unicode positions (including emoji and CRLF), empty and invalid documents, stale versions, cancellation, concurrent requests, and document synchronization.
9. Record the adoption commit/release and passing test run in this repository's M6 acceptance matrix before marking §22 LSP integration complete.

Do not add LSP libraries or editor-specific code to the formatter's `src/`; do not duplicate the parser or formatting rules in the server.
