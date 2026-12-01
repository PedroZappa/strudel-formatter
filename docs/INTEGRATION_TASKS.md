# Integration tasks for Strudel Formatter consumers

This file lists integration work that connects the formatter to other Strudel projects. The formatter core remains independent of Atlas and LSP.

## LSP integration (already implemented)
- Advertise only implemented capabilities.
- Convert LSP UTF-16 positions to formatter ranges.
- Convert formatter output to text edits.
- Handle stale document versions, cancellation, and concurrent requests.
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
