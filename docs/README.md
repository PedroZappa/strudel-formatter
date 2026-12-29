# Strudel Formatter Documentation

**Status:** Production-readiness sign-off (M6) is complete: all 18 `SPEC.md` §22 rows have evidence in [`ROADMAP.md`](ROADMAP.md#acceptance-matrix-specmd-22), including external LSP adoption in published `strudel-lsp-server`, and four P95 deviations are formally waived with re-measured evidence under parser `3.0.2` / formatter `0.3.0`, re-approved by the maintainer on 2026-12-29 ([waivers](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22)). Version `0.3.1` is published on npm with exact parser pin `tree-sitter-strudel@3.0.2` ([release notes](../CHANGELOG.md)) and pinned by `strudel-lsp-server@1.9.4`; `v0.2.0` remains the last local tag. LSP ownership remains split with the external server ([ADR-014](DECISIONS.md#adr-014--lsp-server-ownership-and-formatter-boundary)). Implementation and validation history is tracked in [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md).

**Authoritative requirements:** [`SPEC.md`](../SPEC.md). If this documentation and `SPEC.md` disagree, `SPEC.md` wins until the specification is explicitly amended.

## Current repository facts

- The repository contains `SPEC.md`, `LICENSE`, this documentation set, pinned parser and toolchain dependencies, benchmarks, fixtures, and LSP integration code.
- `src/` contains the full formatter pipeline: source handling, parser adapter, config, layout engine, rules, range formatting, error recovery, profiles, ignore directives, and Strudel-specific chain/composition handling.
- `lsp/` contains dependency-free conversion/edit helpers outside the formatter core; the LSP server lives in the external [`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server) repository.
- `tests/` contains unit, fixture, property, fuzz, and LSP adapter tests; formatter tests run without launching LSP.
- `npm run next` (`make next`) reports the first unchecked Phase 5 item in [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md); roadmap progress is tracked with `npm run next -- docs/ROADMAP.md`.
- Phases 0–7 are complete; Phase 5 protocol behavior belongs to the external [`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server), which adopted this formatter from `1.2.0` (latest `1.9.4` pins `0.3.1` with parser `3.0.2`).

## Core implementation decisions

These decisions are enforced before implementation:

1. **Reuse `tree-sitter-strudel`.** Do not build another JavaScript or Strudel parser. Do not copy generated parser files into this repository.
2. **Use a document-layout engine.** Syntax rules emit a `Doc` intermediate representation; a renderer resolves groups, indentation, alignment, and line breaks. Rules must not concatenate arbitrary output strings.
3. **Protect mini-notation.** Pattern string contents are opaque by default. Generic JavaScript string rules must not alter musical patterns.
4. **Be conservative on invalid code.** Incomplete expressions are normal in live coding. Unsafe regions are preserved; formatting may be partial and must report it.
5. **Keep formatter tests independent.** The entire formatter suite must run without launching an LSP server or editor.
6. **Do not require semantic analysis.** The CST is sufficient for ordinary formatting. Optional semantic metadata may improve specialized Strudel rules but must not be on the basic formatting path.
7. **Use UTF-16 offsets.** The pinned Node Tree-sitter binding and public API share UTF-16 code-unit offsets; byte counts are metadata only.

## Reading order

1. [`DECISIONS.md`](DECISIONS.md) — enforced architectural decisions and their consequences.
2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — pipeline, dependency boundaries, invariants.
3. [`MODULES.md`](MODULES.md) — concrete planned file/module layout and internal interfaces.
4. [`API.md`](API.md) — public formatter API and result types.
5. [`CONFIGURATION.md`](CONFIGURATION.md) — options, defaults, validation, profiles.
6. [`PARSER_RESEARCH.md`](PARSER_RESEARCH.md) — verified parser contract, CST coverage, decisions, and open risks.
7. [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) — phased plan with testable milestones.
8. [`ROADMAP.md`](ROADMAP.md) — production-readiness record and completed post-`0.2.0` work.
9. [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) — published implementation boundaries and waivers.
10. [`TESTING.md`](TESTING.md) — test architecture and acceptance gates.

## Documentation conventions

- **Must** — requirement from `SPEC.md` or an enforced architectural decision.
- **Should** — recommended implementation direction; may change with evidence.
- **May** — optional or deferred.
- **Planned** — not implemented in this repository.
- **Verified** — confirmed by local evidence in this repository.
- **Research finding** — confirmed from external source at a point in time; must be rechecked against the pinned dependency version.
