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

For whole-document requests, the server calls `createFormatter().format(source, options)` and builds a narrow `TextEdit` over the minimal changed span; `fullDocumentEdit(source, result)` from `strudel-formatter/lsp` remains available for whole-document edits.

## Current verification status

**Current state (2026-12-29):** published `strudel-lsp-server@1.9.4` pins exact
`strudel-formatter@0.3.1` and `tree-sitter-strudel@3.0.2` (server ADR-204/205),
continuing to delegate whole-document and range formatting with narrow edits
(server ADR-196). `strudel-mcp@0.2.1` also consumes `0.3.1` through its Node
formatter bridge. The dated `1.8.0` contract section below remains historical
evidence of the earlier `0.2.0` / `2.2.1` upgrade.

`SPEC.md` §22 "Standard formatting integration" is **met**. Published `strudel-lsp-server` `1.2.0` adopted exact registry `strudel-formatter@0.1.0` for whole-document and range formatting, replacing its earlier indentation-only edits; `1.8.0` is the latest published release and pins exact `strudel-formatter@0.2.0` with `tree-sitter-strudel@2.2.1` (server ADR-186/194/195), returning narrow `TextEdit`s over the minimal UTF-16 changed span (server ADR-196). Upstream evidence: [`FORMATTING.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/FORMATTING.md), [`LSP_FEATURES.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/LSP_FEATURES.md#formatting-policy), [`LSP_PROTOCOL.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/LSP_PROTOCOL.md), [`CHANGELOG.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/CHANGELOG.md), [`DECISIONS.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff), and `test/features/formatting.test.ts` in that repository.

Adapter-level evidence in this repository: `npm test` (tests under `tests/lsp/`) and the conversion helpers above. Protocol-level evidence lives in the external repository and is linked in the [`ROADMAP.md`](ROADMAP.md#acceptance-matrix-specmd-22) acceptance matrix.

## Integration contract for `strudel-lsp-server@1.8.0`

The server's published `1.8.0` integration follows the contract below with `strudel-formatter@0.2.0`; the earlier upgrade from `0.1.0` is complete:

1. Verify the exact pins: `strudel-formatter@0.2.0` and `tree-sitter-strudel@2.2.1`, both `AGPL-3.0-or-later` (server ADR-195).
2. In `textDocument/formatting`, call `createFormatter(options).format(document.getText(), options)` and return a narrow `LspTextEdit` covering only the minimal changed span; `fullDocumentEdit(source, result)` from `strudel-formatter/lsp` remains available for whole-document edits (server ADR-196).
3. In `textDocument/rangeFormatting`, convert the LSP range with `rangeToSourceRange(source, params.range)`, call `formatter.formatRange(source, range, options)`, and return a valid `LspTextEdit`. A whole-document edit built with `fullDocumentEdit` is acceptable; narrow it to the safe region only with a verified diff. The safe-region selection and narrow-edit derivation are documented in [`API.md`](API.md#narrow-edit-contract-for-range-formatting) and pinned by `tests/unit/range/narrow-edit-contract.test.ts`.
4. Use the exported helpers for all conversion: `offsetToPosition`, `positionToOffset`, `rangeToSourceRange`. Do not reimplement UTF-16 conversion in the server.
5. Map LSP client formatting options (`tabSize`, `insertSpaces`) to `tabWidth` and `useTabs`; keep other formatter options at documented defaults unless settings are added deliberately. Exposure of additional existing options was evaluated in [`ADR-016`](DECISIONS.md#adr-016--lsp-configuration-option-exposure-f-4-evaluation); it adds no new settings here.
6. Advertise `documentFormattingProvider` and `documentRangeFormattingProvider` only when the formatter is available. Document version checks, cancellation, and concurrent requests remain server responsibilities.
7. Catch `FormatterConfigError`, `FormatterParserError`, and `FormatterInternalError`; return no edits and log rather than crashing the server. Formatter diagnostics are informational and must not replace the server's own diagnostics.
8. Re-run the external protocol tests (whole-document and range formatting, configuration propagation, Unicode positions including emoji and CRLF, empty and invalid documents, stale versions, cancellation, concurrent requests, and document synchronization) against `0.2.0`.
9. Record the resulting server release and passing test run in this repository's M6 acceptance matrix.

Do not add LSP libraries or editor-specific code to the formatter's `src/`; do not duplicate the parser or formatting rules in the server.
