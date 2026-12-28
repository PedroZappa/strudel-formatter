# Parser Integration Research

**Status:** Phase 0 complete; dependency pin upgraded to `3.0.2` on 2026-12-28 with formatter adaptation and full test verification. Stored parser/benchmark baselines from `2.0.3` and `2.2.1` remain historical evidence.

Research date: 2026-11-30. Pin update: 2026-12-28.

## Selected dependency

Decided 2026-11-30; pin updated 2026-12-28:

- Parser package: `tree-sitter-strudel@3.0.2`
- Source repository: `PedroZappa/tree-sitter-strdl`
- License: `AGPL-3.0-or-later`, explicitly accepted by the project owner after review
- Tree-sitter runtime: `tree-sitter@0.25.1`, exact pin
- Version policy: exact pins only; no caret ranges for parser or runtime

The decision follows `ADR-007` in [`DECISIONS.md`](DECISIONS.md). It resolves the earlier MIT-only preference in favor of the latest PedroZappa release.

## Why this document exists

`SPEC.md` requires reuse of `tree-sitter-strudel`, forbids a second parser, and requires verification of parser capabilities before implementation. This document records the public-source findings, the local Phase 0 verification, the resulting decisions, and the risks that remain open.

## Evidence reviewed

- npm registry metadata for `tree-sitter-strudel`: <https://registry.npmjs.org/tree-sitter-strudel/latest>
- Upstream repository README: <https://github.com/PedroZappa/tree-sitter-strdl>
- Grammar architecture: <https://github.com/PedroZappa/tree-sitter-strdl/blob/main/docs/grammar-architecture.md>
- Syntax coverage matrix: <https://github.com/PedroZappa/tree-sitter-strdl/blob/main/docs/syntax-coverage-matrix.md>
- Compatibility policy: <https://github.com/PedroZappa/tree-sitter-strdl/blob/main/docs/compatibility.md>
- npm registry metadata for the similarly named `tree-sitter-strdl`: <https://registry.npmjs.org/tree-sitter-strdl/latest>
- Local parser probe: [`spikes/phase0-parser-probe.js`](../spikes/phase0-parser-probe.js)
- Probe output: [`spikes/phase0-output/parser-probe.json`](../spikes/phase0-output/parser-probe.json)
- Raw node-type dump: [`spikes/phase0-output/node-types.json`](../spikes/phase0-output/node-types.json)
- Node-type summary: [`spikes/phase0-output/node-types-summary.json`](../spikes/phase0-output/node-types-summary.json)
- Parser-only baseline: [`benchmarks/results/phase0-parse-baseline.json`](../benchmarks/results/phase0-parse-baseline.json)
- Benchmark datasets: [`benchmarks/datasets/README.md`](../benchmarks/datasets/README.md)

## Findings

### Package and licensing

- `tree-sitter-strudel` latest registry metadata observed at version `2.0.3`, license `AGPL-3.0-only`, CommonJS entry `bindings/node`, with `tree-sitter` as an optional peer dependency at `^0.25.0`.
- The `PedroZappa/tree-sitter-strdl` `main` `package.json` reports version `2.0.3`, npm package name `tree-sitter-strudel`, and `AGPL-3.0-only`.
- The latest GitHub release is `v2.0.3`; its repository `LICENSE` is AGPL-3.0-only.
- Earlier releases, including `1.1.8`, were MIT. The latest MIT release from this repository is `v1.1.8`.
- A separate package named `tree-sitter-strdl` exists with different maintainer and MIT metadata. It is not the selected dependency.
- **Resolved:** Use the latest PedroZappa `tree-sitter-strudel` release and accept AGPL-3.0-or-later. The README/install-name discrepancy is tracked as a documentation inconsistency upstream, not as a reason to choose the other package. The exact pin is now `2.2.1` (see "Parser upgrade to 2.2.1" below); the `2.0.3` findings above record the original Phase 0 evidence.

### Runtime and generated artifacts

- The grammar documentation reports ABI 15.
- Tree-sitter runtime `0.25` or newer is required; older runtimes cannot load the parser.
- Generated parser artifacts are committed in the parser repository.
- The npm package is the primary distribution target; `tree-sitter` is not bundled.
- No WASM or prebuilt native addon is promised by the upstream documentation.
- **Verified locally:** `npm install` loaded the native addon successfully on Node `v26.8.2` with `tree-sitter@0.25.1`, and the `2.2.1` upgrade loaded and passed all 189 tests on Node `v26.15.1`.
- **Verified locally:** The `2.0.3` probe's `node-types.json` contains 86 total node types, 40 named node types, and 31 field names. The installed `2.2.1` grammar ships 112 total node types, 60 named node types, and 40 field names.
- **Verified locally:** `npm run phase0:bench` produced a 12-workload parser-only baseline for `2.0.3`. It is not a formatter benchmark.

### Parser upgrade to 3.0.1 (2026-12-28)

`tree-sitter-strudel@3.0.2` is a major CST release: `assignment_expression` gains a required anonymous `operator` field on every assignment (including `x = y`), `binary_expression.operator` gains `%`, `&&`, `||` and `??`, and host expressions support compound assignments, optional calls/chains and Unicode identifiers. No named node types or other field names changed, so `KNOWN_NAMED_NODE_KINDS` and the node-kind projection remain valid.

Formatter adaptation: `assignmentExpressionRule` emits `node.field("operator")` instead of hardcoding `" = "` (preventing silent corruption of `x += 1` into `x = 1`); `binaryExpressionRule` prefers the `operator` field; `memberExpressionRule`, `subscriptExpressionRule` and `callExpressionRule` preserve `?.`. Regression fixture: `tests/fixtures/whitespace-and-operators/host-operators/`. Deliberate verification: `npm install`, `NO_COLOR=1 make verify` (194/194 tests), and `npm run phase6:bench` (same four waived deviations; see [waiver re-measurement](IMPLEMENTATION_PLAN.md#performance-waiver-re-measurement-2026-12-28)).

### Parser upgrade to 2.2.1 (2026-12-22)

Per the upstream changelog: `2.1.0` parses mini-notation structurally inside double-quoted strings and substitution-free template literals, replacing the earlier flat template element list with `pattern: (mini_pattern)` (a public CST change); `2.2.0` adds sequenced Euclidean forms and aligns the parser's license to `AGPL-3.0-or-later`; `2.2.1` fixes generated-header packaging. Peer range `tree-sitter: ^0.25.0` and ABI 15 are unchanged, so `tree-sitter@0.25.1` remains pinned.

Consequence for the formatter: mini-grammar `ERROR`/`MISSING` nodes inside `string` and `template_string` literal content (for example, quotes inside a template literal) previously caused ancestor `hasError` propagation and verbatim preservation of whole statements. Because mini-notation is protected literal content (ADR-003), `src/parser/cst-view.ts` recomputes `hasError` in a bottom-up pass when the raw tree has errors, suppressing errors under `mini_*` subtrees; `src/syntax/error-regions.ts` skips those nodes. Errors in real JavaScript syntax, including template substitutions and missing literal delimiters, still propagate and are reported. Regression coverage is in `tests/unit/rules/templates.test.ts`.

Stored `2.0.3` benchmarks and performance waivers were re-measured on `2.2.1` (Node `v26.15.1`) and re-approved by the maintainer on 2026-12-22; see [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22), [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md), and [`phase6-performance.json`](../benchmarks/results/phase6-performance.json).

### CST coverage

The documented current grammar exposes approximately 40 named node types and 31 field names. It is intentionally a Strudel-oriented JavaScript subset, not a complete ECMAScript parser.

Documented coverage includes:

- declarations, assignments, labeled statements, blocks, `return`, `try`/`catch`;
- calls, argument lists, nested calls, and method chains via nested `call_expression` and `member_expression`;
- member access and computed access;
- arrow functions, named functions, formal parameters, defaults;
- arrays, array patterns, objects, pairs, computed properties, object spread;
- arithmetic, comparison, unary, assignment, conditional, `await`, `new`, tagged templates;
- parenthesized expressions;
- named imports and exports;
- single/double quoted strings and template substitutions;
- JavaScript and Tidal-style `--` line comments plus block comments.

Documented gaps include:

- object shorthand properties;
- object destructuring;
- rest parameters and spread arguments;
- default imports;
- full ECMAScript constructs such as loops, classes, and bitwise operators.

Parser `3.0.2` closes the former `%` modulo, `&&`, `||`, `??`, optional chaining/call, compound assignment, and non-ASCII identifier gaps, and adds a required `operator` field on `assignment_expression`.

From parser `2.1.0` onward, mini-notation is exposed structurally as `mini_*` subtrees inside strings and substitution-free template literals rather than flat string content. The formatter still treats that content as opaque/protected (ADR-003), and suppresses `ERROR`/`MISSING` nodes confined to those subtrees.

### Source positions

The Node Tree-sitter API names its node offsets `startIndex`/`endIndex` and sometimes documents them as byte offsets. The local probe proves that `tree-sitter@0.25.1` actually returns **UTF-16 code-unit offsets**:

- Sample: `$: note("c3") // 😀 accenté`
- JavaScript string length: 27 UTF-16 code units
- Unicode code points: 26
- UTF-8 bytes: 30
- Comment node: `startIndex: 14`, `endIndex: 27`, `startPosition.column: 14`, `text.length: 13`

This means the parser adapter, formatter internals, public API, and LSP character offsets can all share UTF-16 code-unit offsets. UTF-8 byte counts are metadata only. The decision is recorded in [`ADR-008`](DECISIONS.md) and applied in [`ARCHITECTURE.md`](ARCHITECTURE.md).

### Error recovery

The grammar documentation reports standard Tree-sitter recovery with no custom scanner:

- incomplete calls and argument lists may produce localized `MISSING` terminals;
- some malformed regions produce localized `ERROR` nodes;
- some inputs collapse to a root `ERROR`;
- unfinished strings can consume following source;
- malformed-tree shapes are explicitly not a stable compatibility contract.

This supports the conservative error policy, but formatter recovery tests must be pinned to the exact parser version and must not assume recovery trees remain unchanged.

Locally observed recovery shapes for the pinned version:

- `s("bd` produced `(source_file (expression_statement (identifier))) (ERROR))`; the unfinished string collapsed outside the normal expression tree.
- `stack(\n  s("bd"),\n  s(` produced a root `(ERROR ...)` rather than a localized `MISSING` child.
- `note("c3 e3").sound(` produced a localized `(MISSING ")")` inside `arguments`; this is the third `SPEC.md` §9.1 example.
- `note("c3 e3").sound("sawtooth"` produced the same localized `(MISSING ")")` shape with a partial argument present.
- `const f = x =>` produced `(MISSING number)` as the arrow body.

These shapes confirm that error-region detection must rely on `hasError`, `ERROR`, and `MISSING` rather than fixed tree shapes.

## Node mapping

| Formatting concern | Verified/documented CST support | Formatter action |
|---|---|---|
| Program/statement layout | `source_file`, `expression_statement`, `block`, `labeled_statement` | Top-level rule dispatch and blank-line policy |
| Declarations | `variable_declaration`, `variable_declarator`, `function_declaration`, `formal_parameters` | Statement/function rules |
| Calls | `call_expression`, `arguments`, field `function`, repeated field `argument` | Call layout group |
| Chains | Nested `call_expression` over `member_expression`/`subscript_expression` | Flatten chain for layout while preserving CST order |
| Operators | `binary_expression`, `unary_expression`, `assignment_expression`, `conditional_expression` | Operator spacing and precedence-aware groups |
| Containers | `array`, `object`, `pair`, `computed_property_name`, `spread_element` | Configurable multiline containers |
| Parentheses | `parenthesized_expression` | Preserve explicit grouping |
| Templates | `template_string`, `template_substitution` | Preserve literal text; format substitutions |
| Strings/mini-notation | `string` | Mark content protected |
| Comments | `comment` extras | Attach deterministically to surrounding syntax |
| Imports/exports | `import_declaration`, `export_declaration` and related nodes | Statement formatting for supported forms |
| Invalid code | `ERROR`, `MISSING`, `hasError` | Error-region preservation under active policy |

## Risks

| Risk | Status | Mitigation |
|---|---|---|
| Wrong npm package selected | Resolved | `tree-sitter-strudel@3.0.2` from `PedroZappa/tree-sitter-strdl` is the selected artifact. |
| License incompatible with project distribution | Resolved by owner decision | AGPL-3.0-or-later accepted; license recorded in `package.json`, `package-lock.json`, and ADR-007. |
| ABI/runtime mismatch | Verified | Exact `tree-sitter@0.25.1` pin loads the parser on Node `v26.8.2` (`2.0.3`) and `v26.15.1` (`2.2.1`). |
| CST breaking change between versions | Realized in 2.1.0, mitigated | Exact pins; Phase 0 node kinds/fields captured in probe output; `mini_*` literal subtrees are treated as protected content, and parser contract tests are required before formatter rule upgrades. |
| Unsupported JavaScript syntax | Open, mitigated | Preserve verbatim and report `UNSUPPORTED_SYNTAX`; request upstream grammar support if needed. |
| Malformed-tree instability | Open, mitigated | Treat recovery as best-effort; test exact pinned version; separate stable and recovery fixtures. |
| Native addon build failure | Verified | Clean fresh install loaded the native addon and parsed all probe samples. |
| Offset-model mismatch | Resolved by local evidence | UTF-16 code units adopted canonically; see ADR-008. |

## Phase 0 checklist

- [x] Resolve `tree-sitter-strudel` vs `tree-sitter-strdl` package identity.
- [x] Select an exact version and record its license, repository, runtime peer range, and ABI.
- [x] Obtain explicit approval for dependency installation.
- [x] Install in this repository and run a clean load/parse smoke test.
- [x] Dump `src/node-types.json` for the installed version, persist it as `node-types.json`, and summarize it in `node-types-summary.json`.
- [x] Parse representative valid samples and record CSTs in `parser-probe.json`.
- [x] Probe chains, nested calls, operators, blocks, comments, imports, exports, templates, and strings.
- [x] Probe all three incomplete-code examples from `SPEC.md` §9.1, plus missing-delimiter and incomplete-arrow cases.
- [x] Confirm source-offset behavior with Unicode and CRLF inputs.
- [x] Produce this parser contract report with confirmed, missing, and changed capabilities.
- [x] Freeze `CstNode`/`CstView` and public API interfaces against the installed version.
- [x] Record unresolved upstream gaps; decision is verbatim preservation with `UNSUPPORTED_SYNTAX`.

## Exit criteria

Phase 0 is complete:

- The dependency decision and AGPL license acceptance are approved.
- A clean parser installation parses all probe samples.
- The raw node-type dump, node-type summary, node names, field names, offsets, and recovery behavior are documented for the pinned version.
- The public API and core interfaces are frozen in [`API.md`](API.md) and [`MODULES.md`](MODULES.md).
- A parser-only baseline harness and 12 stored workload datasets exist in `benchmarks/`.
- Remaining risks are open, mitigated, and recorded above.

Phase 1 may now begin. Formatter latency targets cannot be evaluated until a formatter exists; the Phase 0 baseline covers parsing only.
