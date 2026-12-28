# Architectural Decisions

This document records the decisions that must be enforced before implementation. They are not optional optimizations.

## ADR-001 — Reuse the Strudel Tree-sitter parser

**Decision:** The formatter depends on the independently maintained `tree-sitter-strudel` parser and its CST. It never implements another Strudel/JavaScript parser, copies generated parser artifacts, or maintains a second grammar.

**Why:** A second parser would drift from the language tooling, duplicate maintenance, and make the formatter responsible for syntax evolution.

**Consequences:**

- Phase 0 verified the exact npm package, version, license, runtime compatibility, node kinds, fields, source positions, and error-recovery behavior; see [`PARSER_RESEARCH.md`](PARSER_RESEARCH.md).
- If required syntax nodes or positions are missing, the response is a documented parser gap and a proposed upstream change, not a local alternative grammar.
- Unsupported syntax is preserved as opaque source rather than guessed.

## ADR-002 — Use a document-layout engine

**Decision:** Syntax rules emit an intermediate `Doc` tree. A renderer performs width calculation, grouping, indentation, alignment, break propagation, and output generation.

**Why:** Line breaking in nested calls, arrays, objects, and method chains is not maintainable as ad hoc string concatenation. A layout model gives one consistent mechanism for all constructs.

**Consequences:**

- Rules describe structure and alternatives, not final whitespace.
- Layout resolution must be deterministic and bounded for deeply nested input.
- The renderer is independently testable from syntax rules.

## ADR-003 — Treat mini-notation as protected content

**Decision:** String contents, template literal text, and embedded pattern syntax are opaque by default. Mini-notation characters, ordering, escapes, and meaningful whitespace are preserved exactly.

**Why:** A generic JavaScript formatter can silently change musical meaning by normalizing pattern strings.

**Consequences:**

- Only the surrounding JavaScript syntax is formatted.
- Quote conversion is allowed only when proven semantics-preserving.
- In v1, `miniNotation.preserveContent` accepts only `true`; allowing `false` requires a separately specified and tested safe transformation policy.

## ADR-004 — Be conservative on invalid and incomplete code

**Decision:** Parsing errors do not automatically abort formatting. The formatter identifies error regions, formats safe regions, leaves unsafe regions verbatim unchanged, and reports partial output.

**Why:** Strudel is live-coded; unfinished expressions are normal. A formatter that refuses all incomplete documents would be unusable in the intended workflow.

**Consequences:**

- Three error policies are supported: `strict`, `safe`, and `best-effort`; default is `safe`.
- The formatter must not invent missing syntax or repair code.
- Recovery output is not guaranteed stable across parser versions because malformed-tree shapes are not a stable parser contract.

## ADR-005 — Keep the formatter independently testable

**Decision:** The formatter has no LSP dependency. Its complete test suite runs directly against source strings without launching a language server, editor, Neovim, or VS Code.

**Why:** Editor transport setup would slow tests, hide formatter bugs behind integration failures, and violate the dependency boundary.

**Consequences:**

- Core tests cover rules, layout, configuration, range formatting, idempotency, determinism, preservation, and error policies using the public formatter API.
- LSP integration tests live in a separate suite and depend on formatter tests passing first.

## ADR-006 — Do not require the semantic analyzer

**Decision:** Basic formatting depends only on the source document, parser, CST, configuration, and syntax-level metadata. Semantic analysis is optional and injected only for specialized rules that can justify it.

**Why:** Formatting must remain fast, usable before semantic analysis is ready, and resilient when semantic analysis cannot handle incomplete code.

**Consequences:**

- No import from a semantic package in the formatter core.
- Default metadata is empty; all rules work with it.
- Any semantic-dependent rule needs a syntax-only fallback and a dedicated test proving it is additive, not required.

## ADR-007 — Pin the PedroZappa parser and accept AGPL-3.0-or-later

**Status:** Decided 2026-11-30; pin updated 2026-12-22.

**Decision:** Pin `tree-sitter-strudel@2.2.1` from `PedroZappa/tree-sitter-strdl`, with `tree-sitter@0.25.1`. Accept the parser's `AGPL-3.0-or-later` license for this project.

**Why:** The user chose the latest PedroZappa parser over the MIT-only constraint after the license conflict was identified. The original pin was `2.0.3`; on 2026-12-22 the pin was updated to the latest release `2.2.1`, which adds structural mini-notation parsing inside strings and templates (2.1.0), expands Euclidean forms (2.2.0), and aligns its own license to `AGPL-3.0-or-later` (2.2.0). ABI 15 and the `tree-sitter@0.25.1` runtime peer range remain compatible.

**Consequences:**

- Exact versions are pinned; no caret ranges for parser or runtime.
- License and attribution obligations are recorded in package metadata and [`PARSER_RESEARCH.md`](PARSER_RESEARCH.md).
- The formatter must not copy generated parser artifacts into this repository.
- The Phase 0 CST contract was verified locally with `npm run phase0:probe` for `2.0.3`; generated artifacts are in `spikes/phase0-output/`. Parser `2.1.0` changed the literal CST (`pattern: (mini_pattern)`), so `src/parser/cst-view.ts` and `src/syntax/error-regions.ts` suppress `ERROR`/`MISSING` nodes confined to `mini_*` literal subtrees (ADR-003).
- A parser-only performance baseline exists at `benchmarks/results/phase0-parse-baseline.json`; the stored `2.0.3` measurements and waivers were re-measured on `2.2.1` and re-approved on 2026-12-22 ([waivers](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22), [`phase6-performance.json`](../benchmarks/results/phase6-performance.json)).

## ADR-008 — Use UTF-16 code units as canonical offsets

**Status:** Decided 2026-11-30 from the Phase 0 local probe.

**Decision:** Internal source spans and the public API use zero-based UTF-16 code-unit offsets. `tree-sitter@0.25.1` exposes `startIndex`/`endIndex` and point columns in UTF-16 code units despite documentation that calls them byte offsets. Source slices are ordinary JavaScript string slices.

**Why:** The formatter consumes JavaScript strings and the parser binding already reports UTF-16 offsets. Adding a byte-offset layer would introduce conversion risk without benefit. Local verification showed a comment with `startIndex: 14`, `endIndex: 27`, and `Point.column: 14` for source with 27 UTF-16 code units, 26 Unicode code points, and 30 UTF-8 bytes.

**Consequences:**

- `SourceSpan` fields are `startUtf16` and `endUtf16`; `SyntaxPosition.column` is `utf16Column`.
- No byte/UTF-16 conversion is needed between the parser adapter and formatter rules.
- LSP conversion is limited to mapping line/character positions to UTF-16 offsets and back at the LSP boundary.
- UTF-8 byte counts may be recorded as metadata, but must not be used as formatter offsets.
- Unicode, emoji, CRLF, and mixed-line-ending tests remain mandatory.

## ADR-009 — Phase 1 toolchain and deferred API behavior

**Status:** Decided 2026-11-30.

**Decision:** Use `typescript@5.9.3` and `@types/node@26.6.11` as exact-pinned dev dependencies, compile with `tsc`, and test with Node's built-in `node:test` runner. Keep `formatRange` present but throwing a clear `FormatterInternalError` until Phase 4. Accept and validate `profile` in Phase 1, defaulting to `standard`, without applying profile presets until Phase 4. Refine the public option type from `Partial<FormatConfig>` to `PartialFormatConfig` so nested objects may be partial while runtime validation remains strict.

**Why:** The user approved this toolchain and these deferrals before Phase 1 implementation. Requiring complete nested configuration objects would make the documented partial merge behavior needlessly awkward in TypeScript, while still allowing invalid values to be rejected at runtime.

**Consequences:**

- Exact dev dependency pins are recorded in `package.json` and `package-lock.json`; no test framework dependency was added.
- Per-call and instance options share the same `PartialFormatConfig` type and validation rules.
- `formatRange` throws until Phase 4; callers must not rely on it for partial formatting yet.
- Profiles are machine-validated but have no layout effect in Phase 1.
- Phase 1 records a no-op formatter baseline; formatter latency targets remain unevaluated until syntax rules exist.

## ADR-010 — Bootstrap rule dispatch with no-op rules

**Status:** Decided 2026-11-30.

**Decision:** Bootstrap Phase 2 rule dispatch by registering all 40 named node kinds verified in Phase 0 to the temporary no-op rule. Wire `formatDocument` through the dispatcher. `formatNode` emits verbatim source and records `UNSUPPORTED_SYNTAX` with `warning` severity only for genuinely unregistered node kinds.

**Why:** The user chose this bootstrap so valid and incomplete source remains unchanged and free of spurious unsupported-syntax warnings while fundamental rules are implemented incrementally. Explicit registrations make the remaining real rules visible.

**Consequences:**

- `KNOWN_NAMED_NODE_KINDS` is checked against the stored Phase 0 node type summary.
- Unknown syntax is never dropped; it is preserved verbatim with its exact UTF-16 span.
- `UNSUPPORTED_SYNTAX` uses `warning` severity; syntax errors remain `error`.
- Bootstrap rules must be replaced one phase item at a time, with tests for each replacement.

## ADR-011 — Chain view scope

**Status:** Decided 2026-12-01 (user decision before Phase 3 Work 1).

**Decision:** The internal chain view treats method calls, plain property access (`a.b`), and bracket access (`x[0]`) as links. It flattens the nested `call_expression` / `member_expression` / `subscript_expression` CST shape into receiver plus source-ordered steps, keeping the exact trivia gap and selector (`"."`, `"?."`, `"["`, `"("`) for every step. Later `chainStyle` rules may still keep non-call links visually flat.

**Why:** The pinned parser represents chains as nested call/member nodes, and the documented node mapping assigns both member and subscript expressions to chain rules. Including all three link kinds preserves ordering and avoids splitting one syntactic chain across unrelated rules.

**Consequences:**

- `readChainView` returns `undefined` for non-chains, error-bearing nodes, and shapes that cannot be reconstructed losslessly from receiver, gaps, and step text.
- Parenthesized receivers are never flattened through; the inner chain remains a separate view reached through the receiver.
- Comments between links are recorded verbatim in `gap` and flagged via `hasComments` so layout rules can conservatively fall back.
- The view is internal only; public formatter behavior is unchanged until layout rules consume it.

## ADR-012 — Chain layout semantics

**Status:** Decided 2026-12-01 (user decision before Phase 3 Work 2).

**Decision:** `chainStyle` is width-driven. Every style keeps a chain on one line when it fits `printWidth`. When a chain does not fit, or `preserve` sees author line breaks, steps are emitted one per line with a leading dot indented one level. `leading-dot` and `compact` collapse author line breaks; `preserve` retains them, normalized to one step per line. Chains whose gaps contain comments are preserved verbatim and skip chain layout.

**Why:** This keeps short chains compact, gives long chains a predictable, Prettier-like layout, and prevents comments from being moved.

**Consequences:**

- `chainExpressionRule` consumes `readChainView` and falls back to the previous node rules for non-chains, error-bearing nodes, and comment-bearing gaps.
- `compact` and `leading-dot` currently differ only in explicit configuration intent and profile use; both use width-driven breaking.
- `preserve` forces breaks for author-broken chains and otherwise behaves like the width-driven styles.

## ADR-013 — Ignore directives

**Status:** Decided 2026-12-01 (user decision before Phase 4 Work 6).

**Decision:** v1 supports formatter control comments using the syntax documented in `SPEC.md` section 11.5: `// strudel-format-ignore` applies to the following statement, and `// strudel-format-ignore-start` / `// strudel-format-ignore-end` delimit a region. Malformed or unmatched directives are reported as diagnostics and leave the affected source unchanged.

**Why:** The documented syntax gives editors and users a predictable, comment-based escape hatch without changing parser behavior.

**Consequences:**

- Ignore directives are recognized only as whole-line comments with exact directive text after optional leading whitespace.
- A malformed or unmatched directive is never silently treated as an ordinary comment; it produces a diagnostic and preserves source.
- Implementation is deferred to the Phase 4 ignore-directive milestone; no formatter behavior changes in this decision.

## ADR-014 — LSP server ownership and formatter boundary

**Status:** Decided 2026-12-02 (maintainer decision; roadmap M2).

**Decision:** The LSP server is owned by the external [`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server) repository. This repository is a formatter library: it owns the public `Formatter` API and the small conversion helpers in `lsp/format-adapter.ts`, including bidirectional UTF-16 position/offset conversion and whole-document edit construction. All protocol concerns — transport, capability advertisement, document versions, cancellation, concurrent requests, and configuration precedence — belong to the external server.

**Why:** The formatter must stay independent of LSP libraries and editor hosts (ADR-005). The external server already provides stdio LSP transport and advertises whole-document and range formatting; keeping protocol logic there avoids a second server and duplicated capabilities.

**Consequences:**

- `src/` must never import an LSP protocol library; `lsp/` contains only pure conversion/edit helpers and is covered by tests that do not start a server.
- The integration contract is documented in [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md). Published `strudel-lsp-server` (`1.2.0` onward, latest `1.8.0`) delegates whole-document and range formatting to this formatter; `1.8.0` pins exact `strudel-formatter@0.2.0` and returns narrow edits over the minimal changed span (server [ADR-195](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-195--a-3-formatter-and-parser-dependency-chain-verification) and [ADR-196](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff)).
- `SPEC.md` §22 "Standard formatting integration" is met with linked external verification evidence in the M6 acceptance matrix in [`ROADMAP.md`](ROADMAP.md#acceptance-matrix-specmd-22).
- Phase 5 items in `IMPLEMENTATION_PLAN.md` that describe protocol behavior are corrected to unchecked; they are not claims about this repository.

## ADR-015 — npm distribution

**Status:** Decided 2026-12-02 (maintainer decision; roadmap M3).

**Decision:** Distribute the formatter as a versioned npm package under AGPL-3.0-or-later, starting at `0.1.0` and prepared at `0.2.0`. The package exposes the public formatter API at the root and the dependency-free LSP conversion helpers at the `./lsp` subpath. Both point at compiled output produced by `prepack`; source, tests, benchmarks, and build metadata are excluded from the published tarball, while `CHANGELOG.md` ships with the package.

**Why:** `strudel-lsp-server` consumes this formatter as a library, and `docs/API.md`'s documented `import { createFormatter } from "strudel-formatter"` currently cannot resolve. A stable entry point and version make integration reproducible without coupling the server to this repository's internal paths.

**Consequences:**

- `npm publish` itself remains a maintainer action and requires explicit approval; this decision prepares distribution metadata, evidence, and the credential-free publishing workflow.
- Publishing uses npm OIDC trusted publishing (`.github/workflows/publish.yml`, triggered by `v*` tags) with `id-token: write` and no long-lived `NPM_TOKEN`; npm generates provenance attestations automatically. The matching trusted publisher must be registered on npmjs.com for `PedroZappa/strudel-formatter` with workflow filename `publish.yml` and direct `npm publish` allowed (for example via `npm trust github strudel-formatter --file publish.yml --repo PedroZappa/strudel-formatter --allow-publish -y` while logged in).
- `prepack` builds the package on every `npm pack`/`npm publish`, so the tarball cannot miss compiled files.
- `engines` and pinned parser versions are published metadata; the AGPL-3.0-or-later license applies to the formatter and its pinned `tree-sitter-strudel@2.2.1` dependency.
- A consumer smoke test validates the packed artifact and both entry points without installing new dependencies.

## ADR-016 — LSP configuration option exposure (F-4 evaluation)

**Status:** Evaluated 2026-12-28 (roadmap F-4); no formatter option, API, or server setting is added.

**Problem:** F-4 asks whether a subset of the formatter's existing options should be exposed through the external LSP server's configuration. It was blocked on the server's A-1 decision.

**Evidence:**

- [ADR-014](#adr-014--lsp-server-ownership-and-formatter-boundary): the external server owns configuration precedence and capability advertisement; this repository owns only the public `Formatter` API and pure conversion/edit helpers in `lsp/`.
- `strudel-lsp-server` ADR-196 (accepted 2026-12-28) resolved A-1 with a minimal server-side UTF-16 diff instead of waiting for upstream `smallestSafeEnclosingRegion` (F-2); its capability matrix, configuration keys, dependency pins, and package version are unchanged.
- `strudel-lsp-server` ADR-034, ADR-052, and `docs/FORMATTING.md`: formatting maps only standard LSP `tabSize`/`insertSpaces` to `tabWidth`/`useTabs`; no custom formatting setting exists and internal engine settings remain unexposed.
- [`CONFIGURATION.md`](CONFIGURATION.md): every formatter option is already validated through `PartialFormatConfig`, and `format`/`formatRange` accept per-request options without formatter changes.

**Alternatives:**

1. Expose no additional options now (recommended).
2. Expose a small subset of existing options as custom server settings.
3. Expose all formatter options or invent LSP-only options (rejected: broadens the server's frozen configuration contract without a demonstrated editor requirement).

**Decision:** Keep this repository's API, options, exports, and version unchanged. The A-1 decision is now recorded upstream, so F-4's blocker is resolved; any option exposure remains a separate server-side additive-MINOR contract decision under the server's ADR-034/052/063 stability boundary. If the server later elects to expose a subset, `printWidth` and `chainStyle` are the safest initial candidates: both are already validated, layout-only, and passable per request through `PartialFormatConfig`. `semi`, `endOfLine`, `quoteStyle`, and `errorPolicy` require separate review for ASI protection, document line endings, semantic preservation, and invalid-source behavior. `miniNotation.preserveContent: false` remains rejected in v1.

**Consequences:**

- No new option, export, config key, version bump, or publishing action in this repository; [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md#integration-contract-for-strudel-lsp-server180) step 5 remains the current mapping contract.
- Downstream option exposure stays in `strudel-lsp-server`'s "Formatting refinement" roadmap candidates.

## ADR-017 — LSP narrow-edit boundary and option-exposure decisions (F-5, F-6)

**Status:** Accepted 2026-12-28 by operator decision (roadmap F-5/F-6). No formatter export, option, version bump, or release action.

**Problem:** F-5 asks both projects to confirm whether this formatter should expose safe-region offsets or narrow-edit results directly, or keep the server-side minimal diff used by `strudel-lsp-server` ADR-196. F-6 asks whether to accept or defer exposing a subset of existing options through LSP configuration, following [ADR-016](#adr-016--lsp-configuration-option-exposure-f-4-evaluation).

**Evidence:**

- [ADR-016](#adr-016--lsp-configuration-option-exposure-f-4-evaluation) evaluated option exposure and recommended `printWidth` and `chainStyle` as the safest future subset without adding any formatter option.
- F-2 documented the internal `SafeRegion` result shape and the surrogate-safe minimal-diff derivation in [`API.md`](API.md#narrow-edit-contract-for-range-formatting), pinned by `tests/unit/range/narrow-edit-contract.test.ts`; `FormatResult` carries no region span and `smallestSafeEnclosingRegion` is not exported by `0.2.0`.
- `strudel-lsp-server` [ADR-196](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff) proved the server-side minimal UTF-16 diff on CRLF and emoji fixtures with unchanged capability and configuration contracts; its frozen v1 settings boundary is recorded in ADR-034/052/063.

**Decision:**

1. **F-5:** Keep the server-side minimal diff as the agreed narrow-edit boundary. `smallestSafeEnclosingRegion` stays internal; no new export, `editRange` field, or version bump is authorized in this repository. The matching upstream decision is recorded in `strudel-lsp-server` [ADR-203](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-203--f-5f-6-formatting-boundary-server-side-narrow-diff-and-deferred-option-exposure).
2. **F-6:** Defer option exposure. No custom formatting settings are added to the LSP configuration; revisit only under a separate server additive-MINOR ADR, starting with `printWidth` and `chainStyle` if a concrete editor requirement appears. The upstream deferral is recorded in the same ADR-203.

**Consequences:**

- The public API, exports, configuration schema, version (`0.2.0`), and full-document result are unchanged; [`LSP_INTEGRATION.md`](LSP_INTEGRATION.md#integration-contract-for-strudel-lsp-server180) remains authoritative for the current contract.
- Roadmap F-5 and F-6 close with linked decisions in both projects; no code change is required here.
