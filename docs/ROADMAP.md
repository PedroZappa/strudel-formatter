# Production Readiness Roadmap

**Status:** M0–M6 recorded complete (2026-12-02 to 2026-12-22); post-0.2.0 items F-1–F-6 are also complete ([Post-0.2.0 work](#post-020-work-opened-2026-12-28)). No unchecked tasks remain. Created 2026-12-02.
**Goal:** Close the gaps found in the 2026-12-02 deployment-readiness assessment and independent code review so the formatter satisfies every mandatory criterion in [`SPEC.md`](../SPEC.md) §22.
**Authority:** `SPEC.md` remains authoritative. If this roadmap and `SPEC.md` disagree, `SPEC.md` wins until it is amended.

**Tracking:** Milestones use `## M<n>` headings and `- [ ]` tasks. Run `npm run next -- docs/ROADMAP.md` to print the first unchecked item; mark an item `[x]` only after its verification evidence is recorded. `npm run next` without arguments still tracks `IMPLEMENTATION_PLAN.md` and is unchanged by this roadmap.

## Baseline (verified 2026-12-02)

- `npm run typecheck` and `npm test` pass: **155 tests, 0 failures**. The formatter core works and is idempotent on representative Strudel/JavaScript source.
- **Correctness defect (runtime-confirmed):** default `semi: false` can change program meaning. `const x=1;[1].forEach(f)` formats to `const x = 1\n[1].forEach(f)` with `changed: true` and no diagnostics; JavaScript parses that as subscripting `1[1]...`. This violates the most important invariant in `SPEC.md` §24 and the semantic-preservation requirement in §22.
- **Config defect (runtime-confirmed):** per-call profiles are silently ineffective. `createFormatter({ profile: "preserve" }).format("a\n  .b()\n  .c()")` keeps the breaks, but `createFormatter().format(src, { profile: "preserve" })` returns `a.b().c()`. Direct options such as `chainStyle` work per-call. Cause: `src/config/resolve.ts:9–46` applies the preset before spreading the already-resolved instance config, so the preset is overwritten.
- **`make ci` / `make verify` fail** at `check-commands` (`Makefile:102–107`): the inline `node -e` uses backslash-newline continuations inside a single-quoted shell argument, producing `SyntaxError: Expected unicode escape` on Node v26.14.0.
- No CI workflow exists (no `.github/workflows/`).
- `lsp/` contains only `format-adapter.ts` (42 lines: `offsetToPosition`, `fullDocumentEdit`). There is no range-formatting position conversion, `textDocument/formatting` or `rangeFormatting` handler, capability advertisement, config precedence, stale-version/cancellation handling, server, or LSP test suite — despite all Phase 5 items being checked in `IMPLEMENTATION_PLAN.md`.
- `package.json` is `version: 0.0.0`, `private: true`, with no `main`, `types`, or `exports`; `docs/API.md:133` nevertheless instructs `import { createFormatter } from "strudel-formatter"`, which cannot resolve. There is no root `README.md`.
- `benchmarks/results/phase6-performance.json`: **5 of 12 workloads miss the P95 budget** (`large-composition` 146.56 ms vs 50 ms, `comment-heavy` 57.05 vs 50, `long-method-chains` 31.05 vs 10, `real-world` 36.79 vs 10, `large-arrays-and-objects` 23.23 vs 10). The ≤5,000 and ≤10,000-line tiers have no datasets.
- Documentation drift: `docs/README.md` claims Phase 0–7 complete and `IMPLEMENTATION_PLAN.md` marks §22 criteria met, but the LSP and performance evidence is missing. "Publish known limitations" is checked without a dedicated limitations document. Property tests replay 8 fixed seeds and the fuzz test is random character soup, both shallower than `docs/TESTING.md` describes.
- **Lower-priority finding (code-confirmed, not executed):** range formatting renders a selected mid-line node at column 0 (`src/formatter.ts:132–151`), so width and alignment decisions can be wrong. Tests only cover a node starting its own line.

## Principles

1. **Correctness first.** The ASI defect in M1 outranks all release/packaging work: a formatter that changes program meaning must not ship.
2. **Fix the gate early.** No completion claim is valid until `make ci` is green locally and in CI.
3. **Evidence over checkboxes.** Every `[x]` needs a recorded command result, test name, benchmark file, or document link.
4. **Correctness over aggressiveness** (`SPEC.md` §23). Never trade musical preservation for layout consistency.
5. **Every fixed bug gets a permanent regression test** (`SPEC.md` §23.16).
6. **Use existing tooling.** `package.json` scripts are authoritative; any new npm script needs a matching `Makefile` target because `check-commands` enforces parity. Do not add dependencies without explicit approval.
7. **Scope discipline.** Atlas integration, semantic analysis, a second parser, and new line-breaking strategies remain out of scope unless `SPEC.md` changes.

## Dependency order

```text
M0 (trustworthy gate) ──> M1 (correctness defects)
                              │
                              ├──> M2 (LSP criterion)
                              ├──> M3 (packaging)
                              ├──> M4 (performance)
                              └──> M5 (docs/test fidelity)
                                        │
                                        v
                                   M6 (sign-off)
```

M0 and M1 may be worked in parallel, but M6 requires all of M1–M5 complete. M2 and M3 each contain a decision gate that must be resolved before implementation.

---

## M0 — Restore a trustworthy verification gate (blocker)

**Goal:** `make ci` exits 0 from a clean checkout and the same gate runs automatically.

- [x] Fix the `check-commands` recipe in `Makefile` (formerly lines 102–107). Replace the multi-line backslash-continued `node -e` with a single-line expression or a small checked-in script under `scripts/`. Keep the rule that every `package.json` script has a matching Make target.
- [x] Add `.github/workflows/ci.yml`: pinned Node version, `npm ci`, then `make ci` on push and pull request. No new dependencies.
- [x] Confirm the gate cannot pass silently: a deliberately broken script/Make-target pair must fail `check-commands` (verify once, then restore).

**Acceptance:** `make ci` green locally and in CI; command-parity check actually executes.
**Verification:** `make ci`.
**Files:** `Makefile`, `.github/workflows/ci.yml` (new), optionally `scripts/`.

**Evidence (2026-12-02):** Recipe now runs `node scripts/check-commands.js`; added the missing `phase2-bench` and `phase6-bench` Make targets that the broken recipe had hidden. `make ci` exits 0 locally (typecheck, 155 tests, command coverage). A fixture with an unmatched script exits 1 with `Missing Makefile targets for npm scripts: phase2:bench`; temporarily adding `zzz:verify` to `package.json` made `make check-commands` exit 2 with `Missing Makefile targets for npm scripts: zzz:verify`, then `package.json` was restored byte-for-byte. `.github/workflows/ci.yml` pins Node 26.14.0 and runs `npm ci` + `make ci` on push/PR; the remote CI run itself has not been observed yet.

---

## M1 — Fix correctness defects before any release (blocker)

**Goal:** Formatting never changes what the source means, and documented per-call options actually take effect.

- [x] Fix the ASI/semicolon defect. With `semi: false`, keep the separator `;` on the preceding statement's line when the next statement starts with a token that could continue it (`[`, `(`, backtick, `+`, `-`, `/`). A leading `;` before the next statement was rejected: the parser folds it into the previous node and breaks idempotency. `semi: true` remains the default-free alternative only by explicit decision.
- [x] Add a regression fixture and unit test using the exact reproducer `const x=1;[1].forEach(f)`; assert the formatted output still parses as two statements and that `format(format(x)) === format(x)`.
- [x] Fix per-call profile resolution in `src/config/resolve.ts:9–46` so a request's `profile` preset is applied against the original request options before the already-resolved instance config is merged. Direct per-call options must keep taking precedence over the preset.
- [x] Add a regression test proving `createFormatter().format(src, { profile: "preserve" })` equals `createFormatter({ profile: "preserve" }).format(src)` for a broken-line chain (`a\n  .b()\n  .c()`), and that an explicit `chainStyle` still overrides the profile.
- [x] Fix or explicitly document the mid-line range layout limitation (`src/formatter.ts:132–151`); add a fixture where the selected node starts mid-line with surrounding indentation. Implemented as column-aware printing rather than post-indenting rendered lines; covered by range unit tests because the fixture runner only exercises full-document `format`.
- [x] Scan for other separator-sensitive cases (template literals, comments, `return`, arrow bodies) and add fixtures if any change meaning. Templates, comments, `return`, arrows, `if`, arrays, and objects were safe; the pinned parser has no `throw`/`yield` statement nodes, so those are preserved verbatim to avoid splitting the keyword from its operand.

**Acceptance:** No semantic change at ASI boundaries; per-call profiles effective; all new regressions covered; existing 155 tests still pass.
**Verification:** `npm test`, the two reproducer scripts from the baseline, `make ci`.
**Files:** `src/rules/statements.ts`, `src/rules/program.ts`, `src/config/resolve.ts`, `src/formatter.ts`, `tests/unit/config/`, `tests/unit/range/`, `tests/fixtures/`.

**Evidence (2026-12-02, ASI tasks):** Maintainer chose protective semicolons with `semi: false` retained (Open decision 1). `const x=1;[1].forEach(f)` now formats to `const x = 1;\n[1].forEach(f)`, re-parses as `variable_declaration` + `expression_statement`, and is idempotent; trailing comments, blank lines, initial hazardous statements, and the equivalent block case are also idempotent. Added `tests/unit/rules/semicolons.test.ts` and `tests/fixtures/whitespace-and-operators/asi-protective-semicolon/`. `make ci` exits 0 with 163 tests passing.

**Evidence (2026-12-02, profile tasks):** Added `resolveConfigLayers` in `src/config/resolve.ts`; `createFormatter` resolves the instance layer then the request layer, applying each layer's profile preset before that layer's explicit options. `format(src, { profile: "preserve" })` now equals `createFormatter({ profile: "preserve" }).format(src)` for `a\n  .b()\n  .c()`; explicit per-call `chainStyle`, request profiles overriding instance options, and unrelated per-call options preserving instance-level choices were verified. Added four tests to `tests/unit/config/profiles.test.ts`; `make ci` exits 0 with 167 tests passing.

**Evidence (2026-12-02, range layout):** Maintainer chose to fix rather than merely document the issue. `PrintOptions` gained `initialColumn`/`initialIndent`; the printer uses the node's visual column for group fitting and the containing line's exact whitespace prefix for continuation lines, replacing the post-render indentation in `src/formatter.ts`. With `printWidth: 80`, `const longName = note(...)...` now wraps in range mode as it does in full-document mode and is idempotent; an indented nested case keeps four-space continuation indents. Added two tests to `tests/unit/range/range-formatting.test.ts`; `make ci` exits 0 with 169 tests passing.

**Evidence (2026-12-02, separator scan):** Probed template literals, comments, `return`, arrow bodies, `if`, `throw`, and `yield`. Templates, comments, `return`, arrows, and `if` were semantically safe. `throw new Error("x")` previously formatted to `throw\nnew Error("x")`, which JavaScript rejects with "Illegal newline after throw"; `throw [1].forEach(f)` became a subscript expression. `src/rules/statements.ts` now detects `throw`/`yield` statements the pinned parser exposes as identifier expressions, and `program.ts`/`blocks.ts` preserve them and their operands verbatim on the original line. Added seven tests in `tests/unit/rules/unparsed-keywords.test.ts` (including compile checks via `new Function`) and fixture `tests/fixtures/unsupported-syntax/throw-expression/`; `make ci` exits 0 with 177 tests passing. The parser gap should be carried into `docs/KNOWN_LIMITATIONS.md` in M5.

---

## M2 — Close the LSP acceptance criterion (blocker; decision gate)

**Goal:** `SPEC.md` §22 "Standard formatting integration" is met with evidence in this repository, or explicitly marked unmet.

**Decision gate:** Does this repository own an LSP server, or is the server external (`strudel-lsp-server`)? Record the answer as a new ADR in `docs/DECISIONS.md` before implementing either option.

- [x] Record the LSP ownership decision in `docs/DECISIONS.md` (new ADR) and update `docs/LSP_INTEGRATION.md` accordingly.
- [x] If the server is **external**: add a `tests/lsp/` suite for the adapter-side items that can be verified here — bidirectional position conversion, full-document edits, range-to-`SourceRange` mapping, configuration propagation, UTF-16 positions (emoji and CRLF), and empty/invalid documents. Document that stale versions, cancellation, concurrent requests, and protocol handlers belong to the external server.
- [x] If the server is **in-repo**: not applicable — maintainer chose the external [`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server).
- [x] Correct Phase 5 `[x]` items in `docs/IMPLEMENTATION_PLAN.md` and the "already implemented" text in `docs/INTEGRATION_TASKS.md` so claims match the artifacts that exist here.
- [x] If any LSP behavior cannot be verified in this repository, mark the §22 LSP criterion unmet and carry that into M6; do not sign off on external evidence alone without a recorded link to it.
- [x] If a new `tests/lsp/` npm script is added, add the matching `Makefile` target before running `make check-commands`. Not applicable: no new script; `tests/lsp/` runs under the existing `npm test` target.

**Acceptance:** LSP criterion marked met with linked evidence, or explicitly blocked; `src/` has no LSP imports; core suite still runs without launching a server.
**Verification:** `npm test`, the LSP suite command, and a search for LSP imports under `src/`.
**Files:** `lsp/`, `tests/lsp/` (new), `docs/DECISIONS.md`, `docs/LSP_INTEGRATION.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/INTEGRATION_TASKS.md`, `package.json` and `Makefile` if a test script is added.

**Evidence (2026-12-02):** Maintainer chose the external server at <https://github.com/PedroZappa/strudel-lsp-server>. ADR-014 and `docs/LSP_INTEGRATION.md` record the split ownership; `docs/IMPLEMENTATION_PLAN.md` Phase 5, `docs/INTEGRATION_TASKS.md`, and `docs/README.md` now distinguish adapter artifacts here from protocol behavior in the external server. `lsp/format-adapter.ts` gained `positionToOffset` and `rangeToSourceRange`; `tests/lsp/format-adapter.test.ts` adds 5 tests (round-trip offsets with emoji/CRLF, range mapping, full-document edits on empty/invalid input, config propagation). `make ci` exits 0 with 182 tests passing. The external server's public README states formatting through `1.1.0` is indentation-only, so §22 LSP integration is recorded as pending external adoption and carried into M6; no external evidence link has been supplied yet.

---

## M3 — Make the library installable and documented (deployment blocker)

**Goal:** A consumer can install/import a versioned package with a documented contract.

**Decision gate:** Publish to npm, or consume internally? Record the choice. Publishing requires removing `private`, assigning a real version, and confirming AGPL-3.0-or-later obligations; internal consumption requires a stable documented import path instead.

- [x] Decide publication vs internal consumption and record it in `docs/DECISIONS.md`.
- [x] Set a real version in `package.json` and `package-lock.json` (suggest `0.1.0` for a first release) and add `main`, `types`, and `exports` pointing at the built entry point. Add `files`, `engines`, `repository`, and `license` metadata if publishing.
- [x] Add a root `README.md` with installation, a minimal `createFormatter().format(...)` example, the pinned parser/Node compatibility, and links to `docs/`. Make sure `docs/API.md:133`'s import example actually resolves.
- [x] Verify the build output is consumable: declarations are emitted (`declaration: true` already set), only the public API in `src/index.ts` is exported, and `npm pack --dry-run` contains the intended files with no build/test artifacts.
- [x] Run a smoke test from a clean consumer directory that imports the built package and formats a representative Strudel snippet. Obtain approval before any dependency install this requires.

**Acceptance:** Package has a version and entry point; `npm pack --dry-run` is clean; a fresh consumer can import the public API; license/version metadata correct.
**Verification:** `npm run build`, `npm pack --dry-run`, consumer smoke test.
**Files:** `package.json`, `package-lock.json`, `README.md` (new), `tsconfig.json` if exports change, `docs/DECISIONS.md`, `docs/API.md`.

**Evidence (2026-12-02):** Maintainer chose npm publication; ADR-015 records the decision and leaves the actual `npm publish` as a separate, approval-gated action. Version `0.1.0` set in `package.json` and `package-lock.json`; `private` removed; `main`/`types`/`exports` added for the root API and the `./lsp` subpath; `files` allowlist contains only `.build/package.json`, `.build/src/`, `.build/lsp/`, `LICENSE`, and `README.md`; `prepack` builds before packing (with matching Make target). A root `README.md` was added. `npm pack --dry-run` produced 133 files with no tests/benchmarks/source; a tarball extracted into a clean temp directory resolved both entry points with `NODE_PATH` pointing at the existing dependencies (no new install), formatted `const x = [1,2,3]`, and reported `formatterVersion: 0.1.0`. `.build/package.json` is included because compiled `formatter.js` reads `../package.json` at runtime. `make ci` exits 0 with 182 tests passing.

---

## M4 — Meet or formally waive the performance targets

**Goal:** Every workload has a measured P95 and each deviation is either fixed or explicitly waived with evidence.

- [x] Add the missing ≤5,000-line and ≤10,000-line datasets to `benchmarks/datasets/` and document them in `benchmarks/datasets/README.md`.
- [x] Re-run `npm run phase6:bench` on the recorded hardware/runtime and store the result file with hardware, runtime, parser/formatter versions, percentiles, and memory.
- [x] Profile the five budget misses, starting with `large-composition` (146.56 ms vs 50 ms). Optimize only measured hotspots; keep preservation, determinism, and the new ASI tests green.
- [x] Either bring all workloads under budget or record a formal, evidence-backed waiver per workload. Update the `[x]` P95 target items in `docs/IMPLEMENTATION_PLAN.md` to reflect reality.
- [x] Note that `benchmarks/compare-performance.js` currently only prints percentile deltas and does not set an exit code. Extend it or add a wrapper so CI can fail on a configured regression threshold, and wire it into the workflow from M0 without making the gate flaky.

**Acceptance:** All 14 workloads have P95 numbers; targets met or waived with recorded evidence; regression comparison available in CI.
**Verification:** `npm run phase6:bench`, `node benchmarks/compare-performance.js <base.json> <candidate.json> <thresholdPercent>`, `npm test`.
**Files:** `benchmarks/datasets/`, `benchmarks/results/`, `benchmarks/compare-performance.js`, performance-sensitive `src/` modules, `docs/IMPLEMENTATION_PLAN.md`, `.github/workflows/ci.yml`.

**Evidence (2026-12-02, datasets):** Added `large-document-5000.strdl` (5,000 lines) and `large-document-10000.strdl` (10,000 lines), deterministic composition/pattern files that parse with zero diagnostics and no changes under the default formatter. Registered both in `benchmarks/phase6-performance.js` and documented them in `benchmarks/datasets/README.md`; the harness worker timeout was raised from 120 s to 300 s and the scope text updated to 14 workloads. Single-iteration worker smoke runs measured ~2.46 s and ~4.83 s respectively. Full P95 measurement is the next task.

**Evidence (2026-12-02, full benchmark):** `npm run phase6:bench` exited 0 and rewrote `benchmarks/results/phase6-performance.json` with all 14 workloads, P50/P95/P99, mean/min/max/stddev, throughput, and memory. Hardware: linux x64, 12th Gen Intel i9-12900KF, Node v26.14.0; versions: tree-sitter 0.25.1, parser 2.0.3, formatter 0.1.0. Summary: 7 passed, 7 deviations — `large-composition` 143.32 ms vs 50, `long-method-chains` 31.33 vs 10, `large-arrays-and-objects` 22.62 vs 10, `comment-heavy` 65.71 vs 50, `real-world` 36.65 vs 10, `large-document-5000` 2318.32 vs 200, `large-document-10000` 4814.68 vs 500. The large-document tiers are ~11× over budget; a decision on optimization versus formal waivers is required before the remaining M4 tasks.

**Evidence (2026-12-02, optimization):** Maintainer chose a hybrid of optimization and waivers. Phase timing and a Node CPU profile identified repeated native CST child materialization, eager text/position reads, full error/protected/comment walks, and a per-node comment scan as hotspots. Changes: cached `children`/`namedChildren`/field lookups in `src/parser/cst-view.ts`, made `text`/`span` lazy, memoized the node walk, skipped error scanning when the tree root has no error (`src/syntax/error-regions.ts`), skipped protected-region collection in full-document formatting (only range safety uses it), skipped comment analysis when the source has no comment markers, and skipped the per-node comment scan when the comment table is empty (`src/rules/dispatch.ts`). `make ci` exits 0 with 182 tests passing. A fresh `npm run phase6:bench` improved the result to 10 passed / 4 deviations: `large-composition` 68.29 ms vs 50, `real-world` 21.54 vs 10, `large-document-5000` 619.44 vs 200, `large-document-10000` 1235.73 vs 500. Three earlier misses (`long-method-chains`, `large-arrays-and-objects`, `comment-heavy`) now meet budget.

**Evidence (2026-12-02, waivers):** `docs/IMPLEMENTATION_PLAN.md` now marks all four P95 tier items unchecked with per-tier deviation notes and adds a "Performance waivers" table recording workload, lines, measured P95, budget, ratio, evidence-backed rationale, approver (hybrid decision), and the condition to re-measure on dependency/hardware changes. Evidence source for each row: `benchmarks/results/phase6-performance.json`.

**Evidence (2026-12-02, regression gate):** `benchmarks/compare-performance.js` now exits 1 only for P50/P95/P99 regressions at or above a configurable threshold (default 5%), reports improvements without failing, and ignores workloads whose before/after values are under a 5 ms noise floor. Added `make bench-compare` with `BENCH_BASE`, `BENCH_CANDIDATE`, and `BENCH_THRESHOLD` overrides. `.github/workflows/ci.yml` gained a separate `performance` job that runs two short Phase 6 measurements (5 iterations, 1 warmup) on the same runner, compares them with a 25% threshold, and leaves the fast `verify` job unchanged. Verified with synthetic result files: identical and improved candidates exit 0, a 40% regression exits 1, and a sub-5 ms doubling is ignored. The remote CI run itself has not yet been observed.

**Dependency change (2026-12-22):** Parser pin raised from `2.0.3` to `2.2.1` (ADR-007). The four formal P95 waivers were re-measured under `2.2.1` (Node v26.15.1; 30 iterations plus 5 warmup) and re-approved by the maintainer: `real-world` 21.27 ms, `large-composition` 71.41 ms, `large-document-5000` 607.11 ms, `large-document-10000` 1293.08 ms. Updated evidence is in [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22) and [`phase6-performance.json`](../benchmarks/results/phase6-performance.json); the `2.0.3` measurements above remain historical.

---

## M5 — Align documentation and test fidelity with the claims

**Goal:** Documentation describes actual behavior and tests match the documented strategy.

- [x] Add `docs/KNOWN_LIMITATIONS.md` covering: recovery output not stable across parser versions, unsupported syntax preserved verbatim, quote-conversion constraints, no semantic analysis, the LSP boundary, the ASI policy adopted in M1, and any performance waivers from M4. Link it from `docs/README.md`.
- [x] Strengthen the property tests to generate structured valid and malformed source rather than replaying 8 fixed seeds, matching `docs/TESTING.md` §"Property-based tests".
- [x] Strengthen the fuzz test with structured generators: nested calls/containers, long chains, unterminated strings/templates, unbalanced delimiters, comment styles, mixed line endings, and Unicode — not only random characters. Keep the no-crash and determinism assertions.
- [x] Update `docs/README.md` status and the stale Phase 2 hardware note in `docs/IMPLEMENTATION_PLAN.md` (darwin/M4 Pro note vs recorded linux/i9 measurements) so stored evidence is consistent.
- [x] Re-check every §22 row against recorded evidence and fix any remaining doc/behavior mismatch.

**Acceptance:** Documented strategies are implemented; limitations are published; no claim remains without evidence.
**Verification:** `npm test`, documentation review against `SPEC.md` §22.
**Files:** `docs/KNOWN_LIMITATIONS.md` (new), `docs/README.md`, `docs/IMPLEMENTATION_PLAN.md`, `tests/property/`, `tests/fuzz/`.

**Evidence (2026-12-02, limitations):** Added `docs/KNOWN_LIMITATIONS.md` with sections for parser coupling and recovery (including the `throw`/`yield` parser gap), semantic/content preservation (mini-notation opacity, conditional quote conversion, no semantic analysis, ASI policy), the external LSP boundary and pending §22 adoption, measured performance waivers tied to hardware/versions, and scope/release state. All 13 local links were checked to existing files; linked from `docs/README.md` reading order.

**Evidence (2026-12-02, property tests):** Added `tests/property/generators.ts` with deterministic seeded RNG and structured valid/malformed Strudel sources (calls, chains, stacks, arrays, objects, templates, arrows, comments, and incomplete constructs). Rewrote `tests/property/formatting.property.test.ts` to cover determinism (120 cases), idempotency (120), literal/comment/token-order preservation on valid inputs (96), range safety using CST-selected call-expression spans (96), and invalid-config rejection (50). A mid-token random range initially failed because safe regions legitimately expand; the range test now selects a real node span. `make ci` exits 0 with 184 tests passing.

**Evidence (2026-12-02, fuzz tests):** Extended the shared generator with long chains (8–29 steps), depth-3 nested calls/containers, Unicode tokens, line/block comments, unterminated strings/templates, unbalanced delimiters, mixed `\n`/`\r\n`/`\r` endings, and character soup. Rewrote `tests/fuzz/malformed.test.ts` to run 500 structured cases with no-crash and determinism assertions plus 200 mixed-ending cases with diagnostics equality; 41 of those 200 actually contain `\r`. `make ci` exits 0 with 185 tests passing.

**Evidence (2026-12-02, docs alignment):** `docs/README.md` now states that work is complete through M5, only M6 sign-off remains, version `0.1.0` packaging is prepared but publishing is approval-gated, LSP adoption is pending, and four P95 deviations are waived. `docs/IMPLEMENTATION_PLAN.md` marks the darwin/M4 Pro Phase 2 numbers as historical evidence and points to the authoritative 14-workload linux/i9 `phase6-performance.json` result with the waivers table; the old claim that large tiers have no datasets was removed.

**Evidence (2026-12-02, §22 audit):** Re-checked all 18 §22 rows. 17 have local evidence (build/API, parser pin/probe, rule and printer unit tests, fixtures, config tests, recovery/error-policy tests, property and fuzz suites, range tests, benchmark results, waivers, and the public docs). The LSP row remains pending external adoption and is recorded as such in the acceptance matrix. Corrected `IMPLEMENTATION_PLAN.md` Phase 7: acceptance verification is now unchecked pending that row; the "every bug has a regression test" criterion is unchecked because the `check-commands` and packaging-file defects were verified manually rather than by permanent tests; the remaining exit criteria are annotated as not-declared-production-ready and publish-pending.

**Evidence (2026-12-02, acceptance matrix):** All 18 matrix rows now carry concrete file/document links: source/API and tests for formatter architecture, syntax, layout, preservation, config, full/range formatting, recovery, determinism, idempotency, testing and reliability; benchmark results, waivers, and CI workflow for performance; and the public docs for documentation completeness. All 43 unique local links in `ROADMAP.md` were verified to resolve. The LSP row explicitly stays **PENDING** with only adapter-level evidence and still requires an external adoption/verification link.

**Evidence (2026-12-02, regression coverage):** Added `tests/unit/tooling/regressions.test.ts`: one test runs the real `make check-commands` recipe (must exit 0) and verifies `scripts/check-commands.js` exits 1 for an unmatched npm script in a temporary fixture; a second test creates a real npm tarball and asserts it contains `.build/package.json`, the built API entry, and the LSP helper while excluding tests and benchmarks. `IMPLEMENTATION_PLAN.md` Phase 7's "every discovered bug has a permanent regression test" criterion is now checked. `npm test` passes 187 tests.

---

## M6 — Production-readiness sign-off

**Goal:** Declare production-ready only when every mandatory criterion has linked evidence.

- [x] Complete the acceptance matrix below with a link to the test, benchmark result, document, or CI run that proves each row.
- [x] Confirm every discovered bug has a permanent regression test (`SPEC.md` §23.16), including the ASI and per-call profile defects from M1.
- [x] Confirm no blocker from M0–M5 remains open; record any waiver and its approver. The four P95 deviations were re-measured on parser `2.2.1` and re-approved by the maintainer on 2026-12-22; the §22 LSP row is closed with external adoption evidence.
- [x] Update `docs/README.md` status from "Phase 7 complete" to a production-ready statement only after the matrix is complete, and cut the release version from M3. Version `0.2.0` and [CHANGELOG.md](../CHANGELOG.md) are prepared; `npm publish` itself remains an approval-gated maintainer action.

**Acceptance:** All §22 rows have evidence; no open blockers; version and release notes prepared for `0.2.0` (publishing is approval-gated).
**Verification:** `make ci`, `npm run phase6:bench`, final matrix review.
**Files:** `docs/README.md`, this roadmap (acceptance matrix), release metadata.

### Acceptance matrix (`SPEC.md` §22)

| Requirement | Evidence |
|---|---|
| Independent formatter module | [`src/index.ts`](../src/index.ts), [`package.json`](../package.json) exports, [`tests/unit/api/formatter.test.ts`](../tests/unit/api/formatter.test.ts); no LSP imports in `src/` |
| Reuses independent Strudel parser | Pinned `tree-sitter-strudel@2.2.1` in [`package.json`](../package.json), [`PARSER_RESEARCH.md`](PARSER_RESEARCH.md), [`spikes/phase0-parser-probe.js`](../spikes/phase0-parser-probe.js) |
| Syntax-aware formatting | Rule units in [`tests/unit/rules/`](../tests/unit/rules/) and normalized-CST checks in [`fixtures.test.ts`](../tests/fixtures/fixtures.test.ts) |
| Layout engine | [`src/layout/printer.ts`](../src/layout/printer.ts), [`printer.test.ts`](../tests/unit/layout/printer.test.ts), column-aware range tests in [`range-formatting.test.ts`](../tests/unit/range/range-formatting.test.ts) |
| No intentional musical behaviour changes | [`semicolons.test.ts`](../tests/unit/rules/semicolons.test.ts), [`unparsed-keywords.test.ts`](../tests/unit/rules/unparsed-keywords.test.ts), [`formatting.property.test.ts`](../tests/property/formatting.property.test.ts), preservation fixtures |
| Mini-notation preservation | [`tests/fixtures/mini-notation/`](../tests/fixtures/mini-notation/), [`mini-notation.ts`](../src/strudel/mini-notation.ts), [`templates.test.ts`](../tests/unit/rules/templates.test.ts) |
| Comment preservation | [`tests/fixtures/comments-and-blank-lines/`](../tests/fixtures/comments-and-blank-lines/), [`comments.test.ts`](../tests/unit/syntax/comments.test.ts), fixture inventory checks |
| Typed and validated configuration | [`schema.ts`](../src/config/schema.ts), [`config.test.ts`](../tests/unit/config/config.test.ts), [`profiles.test.ts`](../tests/unit/config/profiles.test.ts), [`CONFIGURATION.md`](CONFIGURATION.md) |
| Full-document formatting | [`formatter.test.ts`](../tests/unit/api/formatter.test.ts), [`fixtures.test.ts`](../tests/fixtures/fixtures.test.ts), [`API.md`](API.md) |
| Safe range formatting | [`src/range/boundaries.ts`](../src/range/boundaries.ts), [`tests/unit/range/`](../tests/unit/range/), property range-safety cases |
| Handles incomplete code | [`partial-source.test.ts`](../tests/unit/api/partial-source.test.ts), [`error-policies.test.ts`](../tests/unit/api/error-policies.test.ts), [`incomplete-and-invalid-source/`](../tests/fixtures/incomplete-and-invalid-source/) |
| Determinism | [`formatting.property.test.ts`](../tests/property/formatting.property.test.ts), [`malformed.test.ts`](../tests/fuzz/malformed.test.ts) |
| Idempotency | [`fixtures.test.ts`](../tests/fixtures/fixtures.test.ts), idempotency property in [`formatting.property.test.ts`](../tests/property/formatting.property.test.ts) |
| Standard LSP integration | Local adapter: [`ADR-014`](DECISIONS.md#adr-014--lsp-server-ownership-and-formatter-boundary), [`tests/lsp/format-adapter.test.ts`](../tests/lsp/format-adapter.test.ts), [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md). External verification: published [`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server) (`1.2.0` onward, latest `1.8.0`) depends on exact `strudel-formatter@0.2.0` and delegates whole-document and range formatting to it with narrow edits — see its [`FORMATTING.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/FORMATTING.md), [`LSP_FEATURES.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/LSP_FEATURES.md#formatting-policy), [`CHANGELOG.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/CHANGELOG.md), and [ADR-196](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff). |
| Percentile-based benchmarks | [`phase6-performance.json`](../benchmarks/results/phase6-performance.json) (re-measured on parser `2.2.1`), [waivers](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22), [`ci.yml`](../.github/workflows/ci.yml) regression job |
| Unit, integration, property and fuzz tests | `npm test`: 189 passing across [`tests/unit/`](../tests/unit/), [`tests/fixtures/`](../tests/fixtures/), [`tests/property/`](../tests/property/), [`tests/fuzz/`](../tests/fuzz/), [`tests/lsp/`](../tests/lsp/) |
| No known critical corruption or crash defects | [`malformed.test.ts`](../tests/fuzz/malformed.test.ts), [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md), regression tests in [`tests/unit/rules/`](../tests/unit/rules/) |
| Complete public API and configuration reference | [`API.md`](API.md), [`CONFIGURATION.md`](CONFIGURATION.md), [`README.md`](../README.md), [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) |

**Evidence (2026-12-22, M6 sign-off):** Parser pin raised to `2.2.1` with formatter adaptation and 189 passing tests; four P95 deviations re-measured on `2.2.1` and re-approved by the maintainer; §22 LSP criterion closed by external adoption in published `strudel-lsp-server` (`1.2.0`–`1.7.0`, registry dependency `strudel-formatter@0.1.0`, upstream formatting docs and protocol tests). Version `0.2.0` and [`CHANGELOG.md`](../CHANGELOG.md) are prepared; `npm publish` remains an approval-gated maintainer action.

---

## Post-0.2.0 work (opened 2026-12-28)

Proposed from a cross-project status review. The `v0.2.0` tag and npm
publication are confirmed (F-1). The M6 note that "`npm publish` remains an
approval-gated maintainer action" predates `strudel-lsp-server@1.8.0`, which
pins `strudel-formatter@0.2.0`. That note and the `Draft` header were stale;
F-1 corrects them.

- [x] **F-1 (P0): release status verified 2026-12-28.** The npm registry lists
  `strudel-formatter@0.2.0`; the local `v0.2.0` tag is present. The roadmap
  header was corrected. The stale note in M6 that "`npm publish` remains an
  approval-gated maintainer action" is historical evidence of the prepare step,
  not a current status claim.
- [x] **F-2 (P1): document the narrow-edit contract for the LSP (verified
  2026-12-28).** Documented the `SafeRegion` result shape
  (`{ node, startUtf16, endUtf16, expanded }`), rejection rules, unchanged
  outside-region guarantee, and the surrogate-safe minimal-diff narrow-edit
  derivation in [`API.md`](API.md#narrow-edit-contract-for-range-formatting);
  linked it from [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md#integration-contract-for-strudel-lsp-server180).
  Added `tests/unit/range/narrow-edit-contract.test.ts` pinning exact/expanded/unsafe
  region shapes, prefix/suffix preservation across Unicode and CRLF, containment
  of the narrow edit inside the safe region, surrogate-boundary safety, and
  zero-width edits for `RANGE_NOT_SAFE`. The public API, exports, version
  (`0.2.0`), and full-document result are unchanged. `make ci` exits 0 with 192
  tests passing.
- [x] **F-3 (P2): keep the parser gap visible (verified 2026-12-28).** Added
  `tests/unit/rules/parser-gap.test.ts` as a pin tripwire: it asserts
  `PARSER_VERSION === "2.2.1"`, that the installed `node-types.json` has no
  `throw`/`yield` node kinds, and the observed `expression_statement` shapes for
  `throw new Error("x")` and `yield [1].forEach(f)`. Recorded the re-check
  procedure before any pin bump in
  [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md#parser-coupling-and-recovery).
  `make ci` exits 0 with 193 tests passing.
- [x] **F-4 (P2): option exposure evaluated (2026-12-28).** `strudel-lsp-server`
  A-1 was resolved by [ADR-196](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff)
  (minimal server-side UTF-16 diff; capability and configuration keys unchanged).
  Recorded the evaluation in [`ADR-016`](DECISIONS.md#adr-016--lsp-configuration-option-exposure-f-4-evaluation):
  no new options, exports, or settings here; `printWidth` and `chainStyle` are
  the recommended future server-side subset, and downstream exposure remains a
  separate server contract decision. Linked from
  [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md#integration-contract-for-strudel-lsp-server180).

- [x] **F-5 (P2): confirm the narrow-edit API boundary with the LSP (decided
  2026-12-28).** Operator chose to keep the server-side minimal UTF-16 diff
  (server [ADR-196](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff))
  as the agreed boundary. `smallestSafeEnclosingRegion` stays internal; no new
  export or version bump here. Recorded in [`ADR-017`](DECISIONS.md#adr-017--lsp-narrow-edit-boundary-and-option-exposure-decisions-f-5-f-6)
  and server [ADR-203](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-203--f-5f-6-formatting-boundary-server-side-narrow-diff-and-deferred-option-exposure).
- [x] **F-6 (P2): track the server-side option-exposure decision (decided
  2026-12-28).** Operator chose to defer option exposure; no custom formatting
  settings are added to the LSP configuration. If editor demand arises,
  `printWidth` and `chainStyle` are the recommended starting subset under a
  separate server additive-MINOR ADR. Recorded in
  [`ADR-017`](DECISIONS.md#adr-017--lsp-narrow-edit-boundary-and-option-exposure-decisions-f-5-f-6)
  and server [ADR-203](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-203--f-5f-6-formatting-boundary-server-side-narrow-diff-and-deferred-option-exposure). Exit criteria: server ADR records
  accept or defer, and this roadmap links to it.

## Out of scope

- Atlas integration beyond documentation (`docs/INTEGRATION_TASKS.md`).
- A second parser, copied grammar artifacts, or semantic analysis on the basic formatting path.
- Advanced line-breaking strategies without a justifying fixture.
- Musical optimization or code transformation; the formatter remains a presentation tool (`SPEC.md` §24).

## Open decisions required from the maintainer

1. **Semicolon safety policy (resolved 2026-12-02)** — keep `semi: false` and preserve the separator on the preceding statement's line when the next statement is hazardous. Implemented in M1.
2. **LSP ownership (resolved 2026-12-02)** — external `strudel-lsp-server`; this repository owns only the public API and `lsp/` conversion helpers (M2, [ADR-014](DECISIONS.md#adr-014--lsp-server-ownership-and-formatter-boundary)).
3. **Distribution (resolved 2026-12-02)** — npm publication under AGPL-3.0-or-later; `0.2.0` published 2026-12-22 (M3, [ADR-015](DECISIONS.md#adr-015--npm-distribution), [F-1](#post-020-work-opened-2026-12-28)).
4. **Performance (resolved 2026-12-02)** — hybrid: optimize measured hotspots, then formally waive remaining deviations. Implemented in M4.
5. **CI platform (resolved 2026-12-02)** — GitHub Actions; `.github/workflows/ci.yml` added in M0.

## Current state (2026-12-29)

Published npm version is `0.3.1` with exact `tree-sitter-strudel@3.0.2`;
`strudel-lsp-server@1.9.4` (ADR-204/205) and `strudel-mcp@0.2.1` pin it.
Local tags stop at `v0.2.0` (`0.3.0`/`0.3.1` were published via the registry
fallback). The maintainer re-approved the four waived P95 workloads on
2026-12-29 against the 2026-12-28 re-measurement with parser `3.0.2` and
formatter `0.3.0`. Dated M0–M6 and post-`0.2.0` records above remain immutable
historical evidence.
