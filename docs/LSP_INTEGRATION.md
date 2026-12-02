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
