# LSP Integration Boundary

The formatter core in `src/` has no LSP dependency. LSP integration is provided outside the core:

- `lsp/format-adapter.ts` converts a `FormatResult` into a whole-document LSP text edit without importing LSP types.
- An LSP server (such as `strudel-lsp-server`) calls `createFormatter().format(source)` and applies the returned edit.

The adapter only performs offset-to-position conversion and edit construction. All formatting decisions remain in the formatter core.
