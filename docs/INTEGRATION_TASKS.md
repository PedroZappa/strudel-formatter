# Integration tasks for Strudel Formatter consumers

This file lists integration work that connects the formatter to other Strudel projects. The formatter core remains independent of Atlas and LSP.

## LSP integration (split ownership; see ADR-014)
- External `strudel-lsp-server` owns transport, capability advertisement, document versions, cancellation, concurrent requests, and configuration precedence.
- This repository owns UTF-16 position/range conversion and whole-document edit construction in `lsp/format-adapter.ts`, covered by `tests/lsp/`.
- Adopt `createFormatter().format`/`formatRange` in the external server; its published `1.1.0` formatting is still indentation-only.
- Record the external integration/verification link before marking `SPEC.md` §22 LSP integration complete.
- Keep editor-specific logic out of formatter source.

## Atlas integration (optional, future)
- Use Atlas metadata for syntax documentation or hover help only.
- Do not make formatting decisions depend on Atlas.
- Keep formatter tests runnable without Atlas.

## Editor/plugin integration
- Provide formatter commands to editors through the LSP.
- Support range formatting and ignore directives.
- Document configuration profiles and ignore directives.

## Deferred work
- Advanced line-breaking strategies only if fixtures justify them.
- Additional performance optimizations for 5,000/10,000-line tiers when datasets exist.
- New parser or language features only after parser contract updates.
