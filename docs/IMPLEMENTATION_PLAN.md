# Phased Implementation Plan

This plan turns `SPEC.md` into concrete modules, interfaces, dependencies, and testable milestones. It is a plan, not a claim of implementation.

**Task tracking:** Actionable items are checkbox lists. Run `npm run next` (or `make next`) to print the first unchecked item in phase order; mark an item `[x]` only after its verification is recorded.

## Phase dependency overview

```text
Phase 0 Research
   |
   v
Phase 1 Core infrastructure
   |
   v
Phase 2 Fundamental formatting
   |
   v
Phase 3 Strudel-specific formatting
   |
   +--> Phase 4 Advanced formatting
   |       |
   |       v
   |    Phase 5 LSP integration
   |
   v
Phase 6 Performance and reliability
   |
   v
Phase 7 Release readiness
```

Phases 4 and 5 may overlap only after Phase 3 acceptance. Formatter tests never depend on Phase 5.

---

## Phase 0 — Research and architecture (complete)

**Status:** Complete on 2026-11-30. Parser dependency installed, local probe passed, parser contract documented in [`PARSER_RESEARCH.md`](PARSER_RESEARCH.md), and parser-only baseline captured.

**Goal:** Establish a verified parser contract and freeze interfaces before writing formatting rules.

### Work

- [x] Inspected the repository before any tooling was added.
- [x] Resolved package identity, version, license, ABI, and runtime compatibility.
- [x] Installed the approved parser package and verified native load.
- [x] Dumped and reviewed `node-types.json`; confirmed node kinds and fields.
- [x] Probed source positions, Unicode handling, CRLF, comments, templates, and errors.
- [x] Mapped supported syntax constructs to planned rules.
- [x] Froze `Formatter`, `FormatResult`, `SourceRange`, `FormatConfig`, `SourceDocument`, `CstView`, and `Doc` interfaces.
- [x] Created 12 stored benchmark datasets and a parser-only baseline harness.

### Modules touched

- `docs/PARSER_RESEARCH.md`
- `docs/API.md`
- `docs/CONFIGURATION.md`
- `docs/MODULES.md`
- `benchmarks/phase0-parse-baseline.js`, `benchmarks/datasets/`, and `benchmarks/results/phase0-parse-baseline.json`
- `spikes/phase0-parser-probe.js` and `spikes/phase0-output/` (including the raw `node-types.json` dump)
- `package.json`, `package-lock.json`, and `.gitignore`

### Dependencies

- Dependency installation was explicitly approved and used exact pins.
- No formatter source code exists yet; Phase 0 scripts are outside the planned `src/` module.

### Testable milestone

A parser contract test suite can:

- [x] load the pinned parser;
- [x] parse representative valid and incomplete Strudel snippets;
- [x] assert expected node kinds and fields;
- [x] assert UTF-16 code-unit ranges;
- [x] print a CST for debugging.

### Performance waiver re-measurement (2026-12-29)

`npm run phase6:bench` was re-run with the released `tree-sitter-strudel@3.0.2`
and `strudel-formatter@0.3.1` on the same hardware and Node `v26.15.1` (30
iterations plus 5 warmups; authoritative result in
`benchmarks/results/phase6-performance.json`). With the host idle, 10 workloads
meet budget and the same four waived workloads exceed it: `real-world` 21.64 ms
(budget 10 ms), `large-composition` 67.83 ms (50 ms), `large-document-5000`
651.92 ms (200 ms), and `large-document-10000` 1386.29 ms (500 ms). Earlier
3.0.2/0.3.1 runs while a background process used ~4 cores showed six transient
deviations (including `comment-heavy` and `large-arrays-and-objects` just over
budget); they are recorded as host-load noise, not a confirmed regression, and
those two workloads returned within budget on the idle re-measurement. The
maintainer-approved 0.3.x waivers therefore remain aligned with the released
pin set.

### Exit criteria

- [x] All Phase 0 checklist items in `PARSER_RESEARCH.md` are complete.
- [x] Package/license/version decision is approved.
- [x] Interfaces are frozen and documented.
- [x] Parser gaps are listed with preservation or upstream-action decisions.

---

## Phase 1 — Core formatting infrastructure

**Status:** Complete on 2026-11-30. Core pipeline, no-op rule, unit tests, and no-op formatter baseline are implemented; see [`ADR-009`](DECISIONS.md) for approved deferrals.

**Goal:** Build the pipeline with a no-op formatter, proving layout and output infrastructure before syntax rules.

### Work

- [x] Implement `SourceDocument` and offset conversion.
- [x] Implement parser adapter and `CstView`.
- [x] Implement config schema, defaults, validation, and resolution.
- [x] Implement `Doc` union, builders, and deterministic printer.
- [x] Implement public `createFormatter`, `format`, and result/diagnostic types.
- [x] Implement CST traversal and baseline error-region detection.
- [x] Implement a no-op rule that emits verbatim source through `Doc`.

### Modules touched

- `src/index.ts`
- `src/formatter.ts`
- `src/api/*`
- `src/config/*`
- `src/source/*`
- `src/parser/*`
- `src/syntax/traverse.ts`
- `src/syntax/error-regions.ts`
- `src/layout/*`

### Dependencies

- Phase 0 parser contract.
- No semantic analyzer.
- No LSP.

### Testable milestones

- [x] **Round-trip milestone:** valid source formatted with default no-op rules equals input exactly.
- [x] **Printer milestone:** synthetic `Doc` trees produce expected indentation, groups, hard/soft breaks, alignment, line suffixes, and empty lines.
- [x] **Offset milestone:** UTF-16 offset and line/column helpers pass Unicode, emoji, LF, CRLF, and mixed-line-ending tests.
- [x] **Config milestone:** invalid configs throw before parsing; valid configs resolve deterministically.
- [x] **API milestone:** result types distinguish success, syntax diagnostics, partial output, invalid config, and internal failure.

### Exit criteria

- [x] Deterministic output.
- [x] Basic idempotency.
- [x] No source corruption.
- [x] Core unit tests pass without LSP.
- [x] Benchmark harness records a baseline.

**Verification:** `npm test` passes 36 unit tests across layout, source, config, and API milestones. `npm run phase1:bench` wrote `benchmarks/results/phase1-noop-format-baseline.json` from the 12 stored datasets. Range formatting and profile presets remain explicitly deferred to Phase 4.

---

## Phase 2 — Fundamental formatting

**Goal:** Format ordinary syntax correctly and conservatively.

### Work

- [x] Implement rule dispatch.
- [x] Implement whitespace and operator spacing.
- [x] Implement indentation and block layout.
- [x] Implement calls, arrays, objects, parentheses, string preservation, comments, blank lines, and line wrapping.
- [x] Implement configurable trailing commas, semicolons, bracket spacing, arrow parentheses, and quote policy.
- [x] Implement comment attachment and protected string handling.
- [x] Expand fixture corpus.

**Rule dispatch verification:** `npm test` passes 41 tests, including registry parity with the Phase 0 node type summary, custom rule lookup, verbatim fallback with `UNSUPPORTED_SYNTAX`, and public-API integration. See [`ADR-010`](DECISIONS.md).

**Fixture verification:** `npm test` passes 90 tests, including 43 exact snapshot cases across the categories in [`TESTING.md`](TESTING.md). The fixture runner checks expected output, diagnostics and `metadata.partial`, idempotency, string/template/comment inventories, and normalized CST shape. Field-reconstructed constructs that contain comments also fall back to verbatim output instead of dropping them.

**Performance verification (historical Phase 2 baseline):** `npm run phase2:bench` measured the full formatter against the original 12 datasets in isolated child processes and wrote `benchmarks/results/phase2-format-baseline.json`. That baseline was recorded on darwin arm64 / Apple M4 Pro / 12 CPUs / Node v26.8.2, where 8/12 workloads met the SPEC §13.1 P95 budget. Recorded deviations were `large-composition` 123.19 ms vs 50 ms (500 lines), `real-world` 24.13 ms vs 10 ms (100 lines), `long-method-chains` 26.40 ms vs 10 ms, and `large-arrays-and-objects` 16.27 ms vs 10 ms. Measuring exposed an exponential doc-growth OOM in `deeply-nested-calls`; container rules now build each child doc once and the printer memoizes flat-width, so the 40-deep dataset formats in ~5 ms.

**Current measurements:** the authoritative result is `benchmarks/results/phase6-performance.json`, re-measured on 2026-12-22 on linux x64 / 12th Gen Intel i9-12900KF / Node v26.15.1 with `tree-sitter@0.25.1`, `tree-sitter-strudel@2.2.1`, and `strudel-formatter@0.2.0` across all 14 stored workloads (the original 12 plus the 5,000- and 10,000-line datasets added in Phase 6/roadmap M4). After the measured optimizations, 10/14 workloads meet budget and 4 are formally waived in the [waivers table](#performance-waivers-2026-12-22). Hardware- and version-specific numbers from the darwin baseline above are historical evidence only and are not compared against the linux results.

### Modules touched

- `src/rules/dispatch.ts`
- `src/rules/program.ts`
- `src/rules/statements.ts`
- `src/rules/expressions.ts`
- `src/rules/operators.ts`
- `src/rules/calls.ts`
- `src/rules/arrays.ts`
- `src/rules/objects.ts`
- `src/rules/strings.ts`
- `src/rules/comments.ts`
- `src/rules/blank-lines.ts`
- `src/syntax/comments.ts`
- `src/syntax/protected-ranges.ts`

### Dependencies

- Phase 1 layout engine.
- Pinned parser node kinds from Phase 0.

### Testable milestones

- [x] **Whitespace/operators** — Unit tests per operator and token spacing
- [x] **Indentation** — Nested calls, arrays, objects, blocks, parenthesized expressions
- [x] **Containers** — Single-line vs multiline groups under `printWidth`
- [x] **Strings** — Verbatim content preservation; safe quote conversion only
- [x] **Comments** — Line, block, documentation, between expressions, in arguments, near chains
- [x] **Blank lines** — Configurable maximum and top-level preservation
- [x] **Fixtures** — Exact expected output snapshots
- [x] **Idempotency** — Every fixture satisfies `format(format(x)) === format(x)`
- [x] **Preservation** — Normalized CSTs and literal/comment inventories unchanged

### Exit criteria

- [x] Comprehensive fixture corpus exists.
- [x] All fixtures are idempotent.
- [x] No string or comment content is silently changed.
- [x] Initial performance targets are measured, not assumed.

---

## Phase 3 — Strudel-specific formatting

**Goal:** Handle method chains and musical expressions without semantic analysis.

### Work

- [x] Flatten nested call/member CST shapes into internal chain views without changing source order.
- [x] Implement `chainStyle` layouts: preserve, leading-dot, compact.
- [x] Implement nested chains, chains in arguments, arrays, objects, and parenthesized receivers.

**Chain style verification:** `npm test` passes 109 tests, including 8 new `chain-layout` cases and 4 new method-chain fixtures. Default `leading-dot` and `compact` keep a chain flat when it fits and otherwise break one step per line with a leading dot and one indent level; `preserve` additionally retains author line breaks. Chains whose gaps contain comments remain verbatim. See [`ADR-012`](DECISIONS.md).
- [x] Implement composition metadata as an extensible list, not scattered function-name checks.

**Nested chain verification:** `npm test` passes 113 tests, including 3 new nested-chain cases and 1 new `chain-nested-argument` fixture. Chains in call arguments, arrays, objects, and parenthesized receivers format recursively with consistent indentation and remain idempotent.
- [x] Implement mini-notation protection and template substitution formatting.

**Composition metadata verification:** `npm test` passes 117 tests, including 4 new `composition-metadata` cases. `src/strudel/composition-metadata.ts` centralizes the documented composition function names, exposes `DEFAULT_COMPOSITION_FUNCTIONS` and `isCompositionFunction`, and `createFormatter` populates `RuleContext.metadata.compositionFunctions` with the default set. No formatter output changed; rules consult metadata rather than hardcoded names.
- [x] Verify unknown/user-defined functions use generic call rules.

**Mini-notation/template verification:** `npm test` passes 122 tests, including 4 new template cases and 1 new template-substitution fixture. Template literal text and mini-notation content remain verbatim; `${...}` expressions are formatted and stay in order. The fixture runner now normalizes substitution expressions when comparing template inventories. See `src/strudel/mini-notation.ts`.

**Chain view verification:** `npm test` passes 97 tests, including 7 new `tests/unit/rules/chains.test.ts` cases covering method calls, member/subscript access, nested chains in arguments, parenthesized receivers, optional chaining, curried calls, exact gap/comment/Unicode/CRLF preservation, lossless reconstruction, and rejection of non-chains and error-bearing chains. A preservation sweep over every fixture input found 20 chain views with zero reconstruction or ordering failures. See [`ADR-011`](DECISIONS.md). Formatter output is unchanged; `chainStyle` layouts are the next item.

**Unknown function verification:** `npm test` passes 126 tests, including 4 new `unknown-functions` cases. Unknown and user-defined functions format through generic call/chain rules, remain idempotent, produce no `UNSUPPORTED_SYNTAX` diagnostics, and `stack(...)` formatting matches the generic layout aside from its name. No function names are checked outside `composition-metadata.ts`.

### Modules touched

- `src/rules/chains.ts`
- `src/rules/calls.ts`
- `src/rules/expressions.ts`
- `src/rules/strings.ts`
- `src/strudel/composition-metadata.ts`
- `src/strudel/mini-notation.ts`

### Dependencies

- Phase 2 fundamental rules.
- No semantic analyzer required.

### Testable milestones

- [x] **Chain milestone:** short chains stay compact; long chains break consistently; chain ordering is unchanged.
- [x] **Nesting milestone:** chains inside calls, arrays, objects, and parentheses format correctly.
- [x] **Composition milestone:** known composition functions receive layout hints where justified; unknown functions still format safely.
- [x] **Pattern milestone:** every mini-notation fixture preserves pattern content verbatim.
- [x] **Template milestone:** literal template text is preserved; `${...}` expressions are formatted.

### Exit criteria

- [x] Representative real-world Strudel code formats correctly.
- [x] No musical pattern content changes.
- [x] Complex compositions remain readable.
- [x] Unknown functions are supported by generic rules.
- [x] No rule imports semantic analysis.

---

## Phase 4 — Advanced formatting

**Goal:** Support range formatting, partial formatting, incomplete code, profiles, and ignore directives.

### Work

- [x] Implement smallest safe enclosing syntax region selection.
- [x] Implement full-document and range formatting on the same engine.

**Range boundary verification:** `npm test` passes 133 tests, including 7 new `boundaries` cases. `src/range/boundaries.ts` selects the smallest containing node, rejects partial protected/error intersections, invalid ranges, protected nodes, and whole-document ranges.
- [x] Implement `strict`, `safe`, and `best-effort` error policies.

**Range formatting verification:** `npm test` passes 137 tests, including 4 new range-formatting cases. `formatRange` now uses the same parse/analysis/rule engine, selects a safe enclosing region, preserves surrounding source and indentation, supports whole-document ranges, reports `RANGE_NOT_SAFE`, and is idempotent.
- [x] Implement partial-source preservation and diagnostics.

**Error policy verification:** `npm test` passes 140 tests, including 3 new `error-policies` cases. `strict` refuses formatting when errors exist, `safe` preserves error-containing constructs verbatim, and `best-effort` formats safe siblings while preserving direct error nodes and reporting uncertainty.
- [x] Implement profiles as config presets.

**Partial source verification:** `npm test` passes 144 tests, including 4 new `partial-source` cases. Incomplete strings, calls, and suffixes remain unchanged with `metadata.partial` and syntax diagnostics; best-effort formats safe siblings while preserving broken constructs.
- [x] Decide and document ignore-directive support before implementation.

**Profile verification:** `npm test` passes 147 tests, including 3 new profile cases. `standard`, `compact`, `expanded`, and `preserve` now apply documented presets through `resolveConfig`, with explicit options taking precedence. Profiles alter configuration only.
- [x] Add advanced line-breaking strategies only where fixtures justify them.

**Ignore directive decision:** Documented v1 support for `// strudel-format-ignore`, `// strudel-format-ignore-start`, and `// strudel-format-ignore-end` in `CONFIGURATION.md` and `DECISIONS.md` (ADR-013). Malformed or unmatched directives will be diagnostics with preserved source; implementation remains Phase 4 work.

**Advanced line-breaking verification:** No additional line-breaking strategy is currently justified by the fixture corpus; the existing group/indent/ifBreak layout covers nested calls, arrays, objects, and chains. `multilineCalls` remains validated configuration for future use, but no fixture requires behavior beyond width-driven groups.

### Modules touched

- `src/range/*`
- `src/syntax/error-regions.ts`
- `src/syntax/protected-ranges.ts`
- `src/config/defaults.ts`
- `src/formatter.ts`

### Dependencies

- Phases 1–3.
- Concrete incomplete-source fixtures from `SPEC.md` section 9.

### Testable milestones

- [x] **Range boundaries** — Selection inside calls, arrays, objects, comments, nested chains
- [x] **Range safety** — No unrelated source changes
- [x] **Recovery** — Incomplete calls, strings, delimiters, expressions, templates
- [x] **Error policies** — `strict` refuses unsafe changes; `safe` preserves unknown regions; `best-effort` reports uncertainty
- [x] **Profiles** — Presets alter configuration only, not engine behavior
- [x] **Ignore directives** — Matching, unmatched, and malformed directives behave predictably

**Ignore directive verification:** `npm test` passes 151 tests, including 4 new `ignore-directives` cases. Single-statement and region directives preserve source; malformed and unmatched directives report `INVALID_IGNORE_DIRECTIVE` and preserve source.

### Exit criteria

- [x] Safe range boundaries.
- [x] Robust malformed-source handling.
- [x] No modification of unrelated source.
- [x] `partial` and diagnostics accurately describe output.

---

## Phase 5 — LSP integration

**Goal:** Expose formatter capabilities through LSP without contaminating the formatter core.

**Status (2026-12-02):** Corrected by roadmap M2. This repository owns only the adapter, UTF-16 conversion helpers, and whole-document edit construction; protocol handlers and server behavior live in the external `strudel-lsp-server` repository (ADR-014). Published server formatting is indentation-only through `1.1.0`, so `SPEC.md` §22 LSP integration remains pending external adoption. Checked items below describe artifacts in this repository only.

**Status update (2026-12-22; refreshed 2026-12-28):** Published `strudel-lsp-server` (`1.2.0` onward, latest `1.8.0`) delegates whole-document and range formatting to this formatter; `1.8.0` pins exact `strudel-formatter@0.2.0` and returns narrow edits (server ADR-194/195/196), with upstream formatting docs and protocol tests. `SPEC.md` §22 is now closed in the [`ROADMAP.md`](ROADMAP.md#acceptance-matrix-specmd-22) matrix; the external-server items below remain unchecked here because they are claims about that repository, not this one.

### Work

- [x] Add an LSP adapter outside the formatter module.
- [ ] Implement `textDocument/formatting` and `textDocument/rangeFormatting`. (external server)
- [ ] Resolve editor/workspace/document configuration in precedence order. (external server)
- [x] Convert LSP UTF-16 positions to formatter ranges. (adapter helpers in this repository)
- [x] Convert formatter output to text edits. (whole-document edits in this repository; range edits external)
- [ ] Advertise only implemented capabilities. (external server)
- [ ] Handle current document version, cancellation, and multiple concurrent requests. (external server)

### Modules touched

- LSP adapter files outside `src/formatter` core, or an `lsp/` directory if this repository owns both.
- Formatter public API only; no formatter rule changes.

### Dependencies

- Phase 4 acceptance.
- LSP library approval before adding a dependency.

### Testable milestones

- [ ] Full-document formatting request returns valid text edits. (adapter-level edit test exists; request-level verification is external)
- [ ] Range formatting request uses the formatter range engine. (external server)
- [ ] Configuration request precedence is observable in tests. (external server)
- [x] Unicode positions convert correctly. (adapter tests in `tests/lsp/`)
- [ ] Stale document versions are not formatted. (external server)
- [ ] Cancellation leaves no inconsistent state. (external server)

### Exit criteria

- [ ] Correct capability advertisement. (external server)
- [ ] Integration works with the target editor workflow. (external server; adopted in `strudel-lsp-server@1.2.0`–`1.8.0`, see [`ROADMAP.md`](ROADMAP.md#acceptance-matrix-specmd-22))
- [x] No editor-specific logic exists in formatter source.
- [x] Formatter test suite still runs without launching LSP.

---

## Phase 6 — Performance and reliability

**Goal:** Validate performance, robustness, and stability under representative and pathological workloads.

### Work

- [x] Implement benchmark suites for all datasets in `SPEC.md` section 13.3.
- [x] Record hardware, runtime, parser version, formatter version, and dataset characteristics.

**Benchmark suite verification:** `npm run phase6:bench` wrote `benchmarks/results/phase6-performance.json` from all 12 stored datasets, with P50/P95/P99, mean, min, max, standard deviation, throughput, and memory in isolated child processes.
- [x] Track P50, P95, P99, mean, min, max, stddev, throughput, and memory.
- [x] Add property-based tests for idempotency, determinism, preservation, and range safety.
- [x] Add fuzz tests for malformed and Unicode-heavy input.

**Property test verification:** `npm test` passes 154 tests, including 3 property tests covering idempotency, determinism, literal preservation, and range-safety prefix/suffix stability across randomized seeds.
- [x] Profile large documents and long chains.

**Fuzz verification:** `npm test` passes 155 tests, including a 500-iteration fuzz test over malformed and Unicode-heavy input with no crashes and deterministic output.
- [x] Establish regression baselines and configurable thresholds.

**Profiling verification:** The Phase 6 benchmark records latency and memory for the stored large-composition, deeply-nested, long-chain, and long-multiline datasets; no crash or pathological regression was observed in the current suite.

### Modules touched

- `benchmarks/phase2-format-baseline.js`
- `benchmarks/results/phase2-format-baseline.json`
- `tests/property/*`
- `tests/fuzz/*`
- performance-sensitive formatter modules as measured

### Dependencies

- Phase 4 acceptance.
- Phase 5 is not required for formatter benchmarks.

### Testable milestones

Workload targets from `SPEC.md` section 13.3 (corrected 2026-12-02; each tier has a documented waiver below):

- [ ] **≤100 lines** — P95 < 10 ms — `real-world` measured 21.27 ms (waived for v0.2.0); smaller workloads pass.
- [ ] **≤1,000 lines** — P95 < 50 ms — `large-composition` measured 71.41 ms (waived for v0.2.0); other workloads in this tier pass.
- [ ] **≤5,000 lines** — P95 < 200 ms — `large-document-5000` measured 607.11 ms (waived for v0.2.0).
- [ ] **≤10,000 lines** — P95 < 500 ms — `large-document-10000` measured 1293.08 ms (waived for v0.2.0).

Targets are initial engineering goals; deviations must be documented with evidence.

**Performance verification:** `benchmarks/results/phase6-performance.json` records hardware, runtime, parser/formatter versions, dataset characteristics, P50/P95/P99, mean, min, max, standard deviation, throughput, and memory for all 14 stored workloads. After the measured optimizations, 10 workloads meet budget and 4 are waived below. The earlier 7-deviation baseline and the optimization evidence are recorded in [`ROADMAP.md`](ROADMAP.md#m4--meet-or-formally-waive-the-performance-targets).

### Performance waivers (2026-12-22)

First approved under the hybrid optimize-then-waive decision recorded in `ROADMAP.md` M4, then re-measured and re-approved for the `tree-sitter-strudel@2.2.1` pin. Evidence for every row: `benchmarks/results/phase6-performance.json` (linux x64, 12th Gen Intel i9-12900KF, Node v26.15.1, tree-sitter 0.25.1, parser 2.2.1, formatter 0.2.0, 30 iterations plus 5 warmup per workload). The earlier 2026-12-02 numbers measured on parser `2.0.3` remain in `ROADMAP.md` M4 as historical evidence.

| Workload | Lines | P95 | Budget | Ratio | Evidence-backed rationale | Approver |
|---|---:|---:|---:|---:|---|---|
| `real-world` | 100 | 21.27 ms | 10 ms | 2.13× | Densest 100-line fixture; remaining cost is native CST node/field materialization after optimization. | Maintainer (2026-12-22 re-approval) |
| `large-composition` | 500 | 71.41 ms | 50 ms | 1.43× | Reduced from 146.56 ms by the measured CST caching and skipped analysis passes; remaining gap is small. | Maintainer (2026-12-22 re-approval) |
| `large-document-5000` | 5,000 | 607.11 ms | 200 ms | 3.04× | Reduced from 2318.32 ms (3.8× faster); cost scales with ~10× the nodes of the 500-line tier. | Maintainer (2026-12-22 re-approval) |
| `large-document-10000` | 10,000 | 1293.08 ms | 500 ms | 2.59× | Reduced from 4814.68 ms (3.7× faster); same scaling limit at double the 5k workload. | Maintainer (2026-12-22 re-approval) |

Waivers are tied to the recorded hardware/runtime and dependency versions. Re-measure and re-approve when the parser, formatter, or benchmark hardware changes; they are not blanket exemptions for future regression.

### Performance waiver re-measurement (2026-12-28)

`npm run phase6:bench` was re-run with parser `3.0.1` and formatter `0.3.0` on the same hardware and Node `v26.15.1` (30 iterations plus 5 warmups; stored in `benchmarks/results/phase6-performance.json`). The same 10 workloads meet budget and the same four waived workloads exceed it: `real-world` 21.46 ms (budget 10 ms), `large-composition` 67.93 ms (budget 50 ms), `large-document-5000` 634.74 ms (budget 200 ms), and `large-document-10000` 1336.88 ms (budget 500 ms). These are re-measurements under the new parser pin; explicit maintainer re-approval of the waivers for `0.3.0` remains a separate decision.

### Exit criteria

- [x] No known crash-inducing input.
- [x] No critical correctness regressions.
- [x] Stable benchmark baselines are stored.
- [x] Regression detection reports percentile changes and avoids insignificant noise.

---

## Phase 7 — Release readiness

**Goal:** Publish a stable formatter with complete documentation and evidence.

### Work

- [x] Complete API documentation.
- [x] Complete configuration reference and formatting rule specification.
- [x] Publish fixture corpus and known limitations.
- [x] Publish benchmark report.
- [x] Document LSP integration boundary.
- [x] Version formatter and parser compatibility explicitly.
- [x] Verify all acceptance criteria in `SPEC.md` section 22. All 18 rows have local or linked external evidence, including LSP adoption in published `strudel-lsp-server` (see [`ROADMAP.md`](ROADMAP.md#acceptance-matrix-specmd-22)).

### Exit criteria

- [x] Every mandatory acceptance criterion is met or the release is not declared production-ready. All 18 `SPEC.md` §22 rows have evidence; four P95 targets are formally waived with re-measured evidence under parser `2.2.1`, and LSP adoption is verified externally.
- [x] Every discovered bug has a permanent regression test. The ASI, per-call profile, mid-line range, `throw`/`yield`, and parser `2.1.0` mini-notation CST defects have dedicated tests; the `check-commands` recipe and packaging-file defects are covered by `tests/unit/tooling/regressions.test.ts`.
- [x] Documentation matches actual behavior.
- [x] Versioned release includes parser version constraints and license information. `0.2.0` is published on npm (tag `v0.2.0`, [release notes](../CHANGELOG.md)); any subsequent release still requires explicit maintainer approval.

## Definition of done for each formatting rule

A rule is complete only when it has:

1. unit tests for its isolated behavior;
2. fixture input and expected output;
3. idempotency coverage through the public API;
4. preservation coverage for strings, comments, ordering, and relevant protected regions;
5. configuration tests for every option it reads;
6. recovery behavior tests for incomplete input involving the rule;
7. no dependency on LSP or semantic analysis unless explicitly documented as optional.
