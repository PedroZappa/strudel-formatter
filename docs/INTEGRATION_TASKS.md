# Integration tasks for Strudel Formatter consumers

This file lists integration work that connects the formatter to other Strudel projects. The formatter core remains independent of Atlas and LSP.

## LSP integration (split ownership; see ADR-014)
- External `strudel-lsp-server` owns transport, capability advertisement, document versions, cancellation, concurrent requests, and configuration precedence.
- This repository owns UTF-16 position/range conversion and whole-document edit construction in `lsp/format-adapter.ts`, covered by `tests/lsp/`.
- Adopted in external `strudel-lsp-server@1.2.0` onward (latest `1.8.0`): exact `strudel-formatter@0.2.0` dependency delegating `createFormatter().format`/`formatRange` with narrow edits, and upstream formatting docs and protocol tests linked in the M6 acceptance matrix.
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
- Additional performance optimizations for the four waived workloads when hardware, runtime, parser, or formatter changes trigger re-measurement ([waivers](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22)).
- New parser or language features only after parser contract updates.
