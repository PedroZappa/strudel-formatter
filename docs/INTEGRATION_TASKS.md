# Integration tasks for Strudel Formatter consumers

This file lists integration work that connects the formatter to other Strudel projects. The formatter core remains independent of Atlas and LSP.

## LSP integration (split ownership; see ADR-014)
- External `strudel-lsp-server` owns transport, capability advertisement, document versions, cancellation, concurrent requests, and configuration precedence.
- This repository owns UTF-16 position/range conversion and whole-document edit construction in `lsp/format-adapter.ts`, covered by `tests/lsp/`.
- Adopted in external `strudel-lsp-server@1.2.0` onward (latest `1.7.0`): exact `strudel-formatter@0.1.0` dependency delegating `createFormatter().format`/`formatRange`, with upstream formatting docs and protocol tests linked in the M6 acceptance matrix. Upgrading that server to `0.2.0` is a separate external release step.
- `SPEC.md` §22 LSP integration is recorded as complete with those external links ([LSP_INTEGRATION.md](LSP_INTEGRATION.md), [ROADMAP.md](ROADMAP.md#acceptance-matrix-specmd-22)).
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
