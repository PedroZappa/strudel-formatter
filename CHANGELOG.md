# Changelog

All notable changes to `strudel-formatter` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.1] - 2026-12-28

### Changed

- Updated the exact parser pin from `tree-sitter-strudel@3.0.1` to `3.0.2`, which ships native prebuilds for `--ignore-scripts` consumers. No CST or formatter rule changes relative to `0.3.0`.

## [0.3.0] - 2026-12-28

### Changed

- Upgraded the exact parser pin from `tree-sitter-strudel@2.2.1` to `3.0.2`; `tree-sitter@0.25.1` and ABI 15 remain unchanged. Parser `3.0.2` adds a required `operator` field on `assignment_expression`, widens `binary_expression.operator` with `%`, `&&`, `||` and `??`, and closes the host-expression gaps for compound assignments, optional calls, and Unicode identifiers. See [PARSER_RESEARCH.md](docs/PARSER_RESEARCH.md).

### Fixed

- `assignmentExpressionRule` now emits the parser's `operator` field instead of hardcoding `" = "`, preventing silent corruption of compound assignments (`+=`, `-=`, `*=`, `/=`, `%=`, `&&=`, `||=`, `??=`).
- `binaryExpressionRule` prefers the `operator` field; `memberExpressionRule`, `subscriptExpressionRule`, and `callExpressionRule` preserve `?.` tokens rather than dropping optional chaining. Regression fixture: `tests/fixtures/whitespace-and-operators/host-operators/`.

## [0.2.0] - 2026-12-22

### Changed

- Upgraded the exact parser pin from `tree-sitter-strudel@2.0.3` to `2.2.1`; `tree-sitter@0.25.1` and ABI 15 remain unchanged. Upstream `2.1.0` parses mini-notation structurally inside strings and substitution-free template literals via `pattern: (mini_pattern)`, `2.2.0` adds sequenced Euclidean forms, and `2.2.1` fixes generated-header packaging. See [PARSER_RESEARCH.md](docs/PARSER_RESEARCH.md) and [ADR-007](docs/DECISIONS.md#adr-007--pin-the-pedrozappa-parser-and-accept-agpl-30-or-later).
- Aligned the package license from `AGPL-3.0-only` to `AGPL-3.0-or-later`, matching upstream `tree-sitter-strudel@2.2.1` and the project's `LICENSE` text.
- Re-measured all 14 performance workloads with parser `2.2.1`; the same four P95 deviations are formally waived with updated evidence in [IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22) and [benchmarks/results/phase6-performance.json](benchmarks/results/phase6-performance.json).

### Fixed

- Treated `ERROR`/`MISSING` nodes confined to `mini_*` literal subtrees inside protected strings and template literals as literal content rather than JavaScript syntax errors. Previously, mini-notation-like text containing quotes inside a template literal (for example `` `note("<c3 e3 g3>")` ``) propagated `hasError` up the CST and caused whole statements to be preserved verbatim, including trailing semicolons. Real syntax errors, including template substitutions and missing literal delimiters, are still reported. Regression tests are in [tests/unit/rules/templates.test.ts](tests/unit/rules/templates.test.ts).

### Documentation and integration

- Closed the `SPEC.md` §22 LSP integration criterion with external adoption evidence: published `strudel-lsp-server` (from `1.2.0`, latest `1.7.0`) depends on `strudel-formatter@0.1.0` and delegates whole-document and range formatting to it, with protocol tests recorded upstream. Upgrading the external server from `0.1.0` to `0.2.0` remains its own release step.
- Included `CHANGELOG.md` in the published npm package.

## [0.1.0] - 2026-12-02

### Added

- Initial versioned npm release with CommonJS entry points at the package root and the dependency-free `./lsp` conversion helpers, built by `prepack`.
- Syntax-aware document-layout formatter for Strudel source: full-document and safe-range formatting, typed configuration and profiles, ignore directives, conservative error policies, chain and composition handling, and mini-notation/string/comment preservation.
- Fixture, unit, property, fuzz, and LSP-adapter test suites; 14 percentile-based benchmark workloads and CI performance regression checking.
- Public documentation: [API.md](docs/API.md), [CONFIGURATION.md](docs/CONFIGURATION.md), [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md), [PARSER_RESEARCH.md](docs/PARSER_RESEARCH.md), [ROADMAP.md](docs/ROADMAP.md), and [LSP_INTEGRATION.md](docs/LSP_INTEGRATION.md).
