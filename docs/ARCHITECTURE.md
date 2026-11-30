# Architecture

## Scope

The formatter is an independent TypeScript module. It converts Strudel source text into formatted source text. It does not execute code, resolve symbols, analyze audio behavior, or implement an editor protocol.

## Pipeline

```text
Source text (string)
  -> SourceDocument              // canonical text + UTF-16 offsets and line metadata
  -> Tree-sitter parse           // external parser package
  -> CstView                     // typed access to nodes, fields, tokens, ranges
  -> Formatting analysis         // safe/unsafe regions, comments, protected content
  -> Rule dispatch               // node kind -> Doc
  -> Doc tree                    // structural layout representation
  -> Layout resolver             // groups, widths, breaks, indent, alignment
  -> Output renderer             // line endings, final text
  -> FormatResult                // text + changed + diagnostics + metadata
```

Configuration is read by analysis and rules. Optional semantic metadata enters only at analysis/rule dispatch and has a no-op default.

## Dependency boundaries

Allowed formatter dependencies:

- Tree-sitter runtime and the pinned Strudel grammar package.
- Shared source-document and configuration utilities, if this repository grows into a monorepo.
- Extensible Strudel syntax metadata (for example composition function names).

Forbidden formatter dependencies:

- LSP protocol libraries or editor APIs.
- Neovim, VS Code, or other host integrations.
- Audio engines or Strudel runtime execution.
- A semantic analyzer on the basic formatting path.
- A second parser or copied generated grammar artifacts.

The LSP layer depends on the formatter. The formatter must never depend on the LSP layer.

## Layering

| Layer | Responsibility | May depend on |
|---|---|---|
| `api` | Public entry points and result/error types | config, formatter core |
| `source` | Text, offsets, line endings, slicing | nothing formatter-specific |
| `parser` | Parser invocation and CST adapter | `source`, external parser |
| `syntax` | Node classification, traversal, error regions, comment/protected ranges | `source`, `parser`, config |
| `layout` | `Doc` model, builders, printer, width math | config |
| `rules` | Syntax-to-`Doc` rules | `syntax`, `layout`, config |
| `strudel` | Composition metadata and mini-notation protection | `syntax`, config |
| `range` | Safe region selection and partial formatting | `api` types, `syntax`, formatter core |
| `debug` | Optional inspection output | all read-only layers |

Dependencies point downward. Lower layers must not import upper layers.

## Source-position model

- Internal spans use **zero-based UTF-16 code-unit offsets** into the JavaScript source string.
- `node-tree-sitter@0.25.1` reports `startIndex`/`endIndex` and `Point.column` in UTF-16 code units. Phase 0 verified this locally; see [`ADR-008`](DECISIONS.md).
- The public TypeScript API uses the same UTF-16 code-unit offsets, so no conversion is needed between the parser adapter and API.
- LSP `Position` uses line and UTF-16 character offsets. Conversion to and from formatter offsets happens only at the LSP boundary.
- UTF-8 byte counts and Unicode code-point counts are metadata only. They must not be used as formatter offsets.
- Line and column helpers must be tested with ASCII, Unicode identifiers, emoji, CRLF, and mixed line endings.

Never mix UTF-16 offsets, Unicode code points, and UTF-8 byte offsets in one value type.

## Protected source regions

A protected region is a UTF-16 offset range whose content must be emitted verbatim.

Initial protected regions:

- Mini-notation and all other string literal contents by default.
- Template literal literal text; `${...}` substitutions are formatted as expressions.
- Comment text. Comment location relative to syntax may be normalized only by deterministic comment-attachment rules.
- Nodes marked `ERROR`, incomplete nodes with `MISSING` children, and any region selected for preservation under the active error policy.
- Syntax the formatter does not understand.

The formatter may change delimiters or surrounding whitespace only when the protection policy explicitly allows it and tests prove preservation.

## Error handling model

1. Parse source; record `missing` and `error` nodes.
2. Build safe formatting regions around complete syntax.
3. Apply the configured policy:
   - `strict`: return a diagnostic and no formatted change when unsafe errors exist.
   - `safe`: format safe regions; preserve unsafe regions.
   - `best-effort`: format more aggressively while reporting uncertainty.
4. Never fabricate missing tokens, close unbalanced delimiters, or rewrite source to repair syntax.
5. Set `metadata.partial = true` whenever a region was preserved because of syntax uncertainty.

## Layout model

The `Doc` tree supports at least:

- `text`, `line`, `softline`, `hardline`, `emptyLine`
- `concat`, `group`, `indent`, `align`
- `ifBreak`, `lineSuffix`, `lineSuffixBoundary`
- break propagation tags
- source-preserving text

Groups are fit-tested against remaining width. If a group does not fit, its conditional soft breaks become hard breaks. Nested groups resolve from the outside in. Rendering must be pure and deterministic.

## Optional semantic metadata

```ts
export interface SemanticMetadata {
  // Additive hints only. Absence must never block formatting.
  compositionFunctions?: ReadonlySet<string>;
  knownIdentifiers?: ReadonlySet<string>;
}
```

Rules must have a syntax-only fallback. A semantic hint may change layout only when its rule is explicitly documented and tested.

## Correctness invariants

The formatter must:

- preserve program behavior and musical meaning;
- preserve string, pattern, numeric, identifier, comment, and template content;
- preserve expression, argument, chain, and statement ordering;
- preserve explicit parentheses unless an explicit tested policy says otherwise;
- avoid introducing syntax errors;
- be deterministic and idempotent;
- prefer unchanged source over corrupted source.

## Performance approach

- Parse once per formatting request.
- Keep source slices as ranges; avoid copying large strings unless necessary.
- Traverse the CST once where practical.
- Emit `Doc` nodes with bounded nesting and avoid repeated width scans.
- Benchmark the formatter directly, without LSP transport.
- Measure P50, P95, P99, mean, min, max, standard deviation, throughput, and memory.
