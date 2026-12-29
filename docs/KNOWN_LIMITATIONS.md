# Known limitations

**Verified 2026-12-02; updated 2026-12-28 for the `tree-sitter-strudel@3.0.2` pin.** These are current implementation boundaries, not requirements from [`SPEC.md`](../SPEC.md). When this document and `SPEC.md` disagree, `SPEC.md` wins until it is amended.

## Parser coupling and recovery

- The formatter depends on the pinned `tree-sitter-strudel@3.0.2` grammar. It does not implement a second parser or copy generated grammar artifacts ([ADR-001](DECISIONS.md#adr-001--reuse-the-strudel-tree-sitter-parser)). Since parser `2.1.0`, mini-notation is parsed structurally inside strings and templates; `ERROR`/`MISSING` nodes confined to those `mini_*` literal subtrees are treated as protected content (ADR-003), while errors in real syntax and template substitutions are still reported.
- **Recovery output is not stable across parser versions.** Incomplete source is formatted conservatively by inspecting malformed CST shapes, which are not a stable parser contract. Recovery fixtures must be re-reviewed on every parser upgrade ([ADR-004](DECISIONS.md#adr-004--be-conservative-on-invalid-and-incomplete-code)).
- The pinned parser has no `throw` or `yield` statement nodes; it exposes the keyword as an identifier expression, sometimes split from its operand. The formatter preserves the keyword and its operand verbatim on the original line to avoid producing invalid JavaScript such as `throw\nnew Error("x")`. See `tests/unit/rules/unparsed-keywords.test.ts` and fixture `tests/fixtures/unsupported-syntax/throw-expression/`.
- **Re-check before bumping the parser pin.** `tests/unit/rules/parser-gap.test.ts` asserts the documented pin (`3.0.2`) and that the installed `node-types.json` defines no `throw`/`yield` node kinds, plus their current CST shapes. A pin bump fails `npm test` until this gap is re-verified against the new grammar and the limitation, the test's expected pin, and `src/rules/statements.ts` are updated or removed.
- Unsupported or ambiguous syntax is preserved verbatim, with an `UNSUPPORTED_SYNTAX` diagnostic where the rule dispatcher cannot handle a node. Field-reconstructed constructs that contain comments also fall back to verbatim output so comments are not dropped.

## Semantic and content preservation

- **Mini-notation is opaque.** String and template contents are never rewritten by generic string rules. `miniNotation.preserveContent` accepts only `true` in v1 ([ADR-003](DECISIONS.md#adr-003--treat-mini-notation-as-protected-content)).
- **Quote conversion is conditional.** `quoteStyle: "single" | "double"` converts a delimiter only when the conversion is proven safe; otherwise the original quote is kept. Pattern strings are preserved even when quote conversion is enabled.
- **No semantic analysis is used.** Formatting relies on source text, the CST, configuration, and optional composition-name metadata. Audio behavior, symbols, and module resolution are never analyzed ([ADR-006](DECISIONS.md#adr-006--do-not-require-the-semantic-analyzer)).
- **ASI policy:** with the default `semi: false`, a separator is kept on the preceding statement's line when the next statement starts with `[`, `(`, a template literal, `+`, `-`, or `/`. A leading protective `;` before the next statement was rejected because the parser folds it into the previous node and breaks idempotency. See `tests/unit/rules/semicolons.test.ts` and the M1 evidence in [ROADMAP.md](ROADMAP.md#m1--fix-correctness-defects-before-any-release-blocker).

## LSP boundary

- `src/` has no LSP dependency. `lsp/format-adapter.ts` provides UTF-16 position/offset conversion, LSP-range to `SourceRange` conversion, and whole-document text edits only; `tests/lsp/` tests those helpers without launching a server ([ADR-014](DECISIONS.md#adr-014--lsp-server-ownership-and-formatter-boundary), [LSP_INTEGRATION.md](LSP_INTEGRATION.md)).
- The LSP server is external ([`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server)). Since `1.2.0` it delegates whole-document and range formatting to this formatter, closing `SPEC.md` §22 "Standard formatting integration" with published upstream evidence ([`FORMATTING.md`](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/FORMATTING.md)). The latest published server, `1.9.4`, pins exact `strudel-formatter@0.3.1` and `tree-sitter-strudel@3.0.2`, and narrows edits to the minimal changed span (server [ADR-204/205](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-205--194-publication-evidence-and-current-state-correction) and [ADR-196](https://github.com/PedroZappa/strudel-lsp-server/blob/main/docs/DECISIONS.md#adr-196--a-1-narrow-formatting-edits-via-minimal-server-side-diff)).

## Performance

- After measured optimizations, 10 of 14 benchmark workloads meet their SPEC §13.1 P95 budgets. Four are formally waived with evidence: `real-world`, `large-composition`, `large-document-5000`, and `large-document-10000` ([waivers table](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22), [results](../benchmarks/results/phase6-performance.json)).
- Waivers are tied to the recorded hardware (linux x64, i9-12900KF), Node v26.15.1, and dependency versions. They were re-measured with the released `tree-sitter-strudel@3.0.2` and `strudel-formatter@0.3.1` on 2026-12-29, showing the same four waived deviations; the maintainer had re-approved those four waivers for the 0.3.x baseline on 2026-12-29, following the earlier 2026-12-22 approvals for `2.2.1` / `0.2.0` ([waivers](IMPLEMENTATION_PLAN.md#performance-waivers-2026-12-22), [re-measurement](IMPLEMENTATION_PLAN.md#performance-waiver-re-measurement-2026-12-29)).
- CI regression checking compares two short runs on the same GitHub Actions runner with a 25% threshold and a 5 ms noise floor. It does not compare against the locally recorded baseline because runner hardware differs ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

## Scope and release state

- Atlas integration, a second parser, semantic analysis on the basic formatting path, and new line-breaking strategies without a justifying fixture remain out of scope ([ROADMAP.md](ROADMAP.md#out-of-scope)).
- `0.3.1` is published on npm (exact pin `tree-sitter-strudel@3.0.2`) and pinned by `strudel-lsp-server@1.9.4` and `strudel-mcp@0.2.1`; local `v0.3.0`/`v0.3.1` tags are absent ([release notes](../CHANGELOG.md)). `0.2.0` / tag `v0.2.0` remains the last locally tagged release ([ADR-015](DECISIONS.md#adr-015--npm-distribution), [ROADMAP.md F-1](ROADMAP.md#post-020-work-opened-2026-12-28)). Any future version and `npm publish` still require explicit maintainer approval.
