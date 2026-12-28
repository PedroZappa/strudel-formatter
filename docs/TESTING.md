# Testing Strategy

The formatter test suite must be runnable directly against source strings with no LSP server, editor, Neovim instance, VS Code instance, audio engine, or Strudel runtime.

## Test layers

| Layer | Location | Purpose |
|---|---|---|
| Unit | `tests/unit/` | One rule or utility at a time |
| Layout | `tests/unit/layout/` | Synthetic `Doc` trees and printer behavior |
| Fixture | `tests/fixtures/` | Exact input/output snapshots |
| Idempotency | `tests/fixtures/`, `tests/property/` | Every fixture formatted twice; generated idempotency property |
| Preservation | `tests/fixtures/`, `tests/property/`, `tests/unit/rules/`, `tests/unit/syntax/` | Literals, patterns, comments, ordering, normalized CST |
| Config | `tests/unit/config/` | Defaults, validation, resolution, profiles |
| Range | `tests/unit/range/` | Boundaries, partial formatting, no unrelated edits |
| Recovery | `tests/unit/api/`, `tests/fixtures/incomplete-and-invalid-source/`, `tests/fuzz/` | Incomplete and malformed live-coded source |
| Property | `tests/property/` | Generalized invariants |
| Fuzz | `tests/fuzz/` | Arbitrary source must not crash or corrupt |
| Benchmarks | `benchmarks/` | Independent latency and memory measurement |
| LSP adapter | `tests/lsp/` | UTF-16 conversion, range mapping, edit construction (runs under `npm test`) |
| LSP protocol (external) | `strudel-lsp-server` | Protocol behavior and handlers only (ADR-014) |

The formatter suite must not start an LSP server; `tests/lsp/` exercises only the pure conversion/edit helpers.

## Fixture structure

```text
tests/fixtures/<category>/<case>/
  input.strdl
  expected.strdl
  config.json          # optional; defaults used when absent
  diagnostics.json     # optional expected diagnostic codes
  notes.md             # optional rationale
```

Fixture categories:

- whitespace and operators;
- indentation and blocks;
- calls and nested calls;
- arrays and objects;
- strings and quotes;
- comments and blank lines;
- parenthesized expressions;
- method chains;
- mini-notation;
- templates and tagged templates;
- imports and exports;
- incomplete and invalid source;
- unsupported syntax preserved verbatim;
- real-world Strudel compositions.

## Fixture runner algorithm

For each fixture:

1. Load and validate `config.json`.
2. Call `format(input, config)`.
3. Compare exact output to `expected.strdl`.
4. Assert `format(output, config) === output`.
5. Assert diagnostics match expected codes.
6. Assert preservation checks pass.
7. Assert metadata flags match expected `partial` behavior.

## Preservation checks

Formatting may change whitespace and layout only. Tests must verify:

- string contents are verbatim unchanged unless a proven safe quote conversion is explicitly under test;
- mini-notation contents are unchanged;
- numeric token text and values are unchanged;
- identifiers are unchanged;
- expression, argument, parameter, property, and chain ordering is unchanged;
- comment text and count are unchanged;
- template literal text is unchanged; `${...}` expressions remain in the same order;
- parentheses remain present unless an explicit policy covers the case;
- normalized CSTs of input and output are equivalent for supported valid syntax;
- unsupported syntax is preserved verbatim.

Normalized CST comparison must ignore insignificant whitespace and formatting-only differences while retaining node kinds, fields, operators, and token order.

## Unit test focus

Every rule must be independently testable with a small source snippet and minimal CST context.

Required coverage from `SPEC.md`:

- whitespace and operator spacing;
- indentation;
- function calls and nested calls;
- arrays and objects;
- strings and quote policy;
- comments;
- parentheses;
- method chains;
- blank lines;
- line wrapping;
- trailing commas;
- template literals;
- mini-notation preservation.

## Recovery tests

Use at least the incomplete examples from `SPEC.md` section 9.1 and parser-documented recoverable categories:

- unfinished calls and argument lists;
- missing delimiters;
- missing binary operands;
- unfinished templates;
- incomplete declarations;
- incomplete arrows;
- malformed nested structures;
- valid syntax adjacent to errors.

Each case asserts:

- no crash;
- no invented syntax;
- unsafe region unchanged;
- safe regions formatted according to the active policy;
- diagnostics and `metadata.partial` correct.

Because malformed CST shapes are not a stable parser contract, recovery fixtures must be separated from valid-syntax fixtures and reviewed on parser upgrades.

## Property-based tests

Properties:

- **Idempotency:** `format(format(x)) === format(x)`.
- **Determinism:** repeated calls with identical inputs/config produce identical results.
- **Token preservation:** meaningful tokens appear in the same order.
- **Literal preservation:** string/number/template literal inventory is unchanged.
- **Comment preservation:** comment inventory is unchanged.
- **Ordering preservation:** call arguments and chain steps keep source order.
- **Range safety:** output outside the selected safe region is unchanged.
- **Config validation:** generated invalid configs throw before parsing.

Generators include both valid and malformed Strudel source.

## Fuzz tests

Fuzz inputs include:

- randomly nested calls and containers;
- long method chains;
- unbalanced brackets and parentheses;
- unterminated strings and templates;
- nested mini-notation characters;
- escaped characters and backslashes;
- mixed comment styles;
- unusual whitespace;
- Unicode identifiers, emoji, CRLF, and mixed line endings.

The only acceptable outcomes are a valid `FormatResult` or a documented public error. Crashes, hangs, and corrupted output are failures.

## LSP integration tests

Ownership is split by [ADR-014](DECISIONS.md#adr-014--lsp-server-ownership-and-formatter-boundary) and described in [LSP_INTEGRATION.md](LSP_INTEGRATION.md):

- **Adapter-level (`tests/lsp/`, this repository, runs under `npm test`):** bidirectional UTF-16 offset conversion across Unicode and CRLF, LSP range to `SourceRange` mapping, full-document edit construction on empty and invalid source, and configuration propagation.
- **Protocol-level (external `strudel-lsp-server`):** full-document and range formatting requests, capabilities, configuration precedence, stale document versions, cancellation, concurrent requests, and document synchronization. Protocol tests live there and must not replace formatter-level tests.

## Regression policy

Every discovered formatter bug must add a permanent fixture or unit test containing the original source and expected output. A fix without a regression test is incomplete.

## Benchmark tests

Benchmarks are independent of LSP and must include:

- small, medium, large, and very large documents;
- deeply nested calls;
- long chains;
- large mini-notation strings;
- many patterns;
- large arrays/objects;
- comment-heavy source;
- incomplete source;
- syntax-error-heavy source;
- long multiline expressions;
- real-world compositions.

Record percentile distributions and memory, not just mean latency. Store baselines and compare with configurable thresholds.

## Acceptance mapping

| `SPEC.md` requirement | Primary test |
|---|---|
| Determinism | property + repeated-run API tests |
| Idempotency | every fixture and property tests |
| Syntax-aware formatting | rule unit tests + normalized CST fixtures |
| Mini-notation protection | preservation fixtures |
| Comments | comment fixtures |
| Typed config | config tests |
| Full-document formatting | API fixtures |
| Range formatting | range tests |
| Incomplete code | recovery tests |
| LSP integration | separate LSP suite |
| Performance | benchmark suites |
| No known crashes | fuzz tests |
