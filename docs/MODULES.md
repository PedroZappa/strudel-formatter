# Modules and Internal Interfaces

**Status:** Phases 0–7 implemented and verified (M0–M6 signed off; `0.3.1` published with parser `3.0.2`; local tags stop at `v0.2.0`). Phase 5 protocol behavior and its tests belong to the external `strudel-lsp-server` (ADR-014); this repository owns only the `lsp/` conversion helpers. Paths follow this repository as a standalone formatter module. If this repository is later merged into a monorepo, keep the same internal boundaries and move the tree under the appropriate package.

## Planned file layout

```text
src/
  index.ts                       # public exports
  formatter.ts                   # createFormatter(), format pipeline orchestration
  api/
    types.ts                     # public result/diagnostic/range types
    errors.ts                    # public error classes
  config/
    defaults.ts                  # DEFAULT_FORMAT_CONFIG and profiles
    schema.ts                    # FormatConfig type
    validate.ts                  # config normalization/validation
    resolve.ts                   # partial config merging
  source/
    source-document.ts           # text, UTF-16 offsets, line metadata, slices
    line-endings.ts              # detection and rendering
    ranges.ts                    # source range utilities
  parser/
    strudel-parser.ts            # pinned parser/runtime adapter
    cst-view.ts                  # typed node/field/token access
    cst-types.ts                 # local aliases for pinned node kinds
  syntax/
    traverse.ts                  # ordered CST walk
    classify.ts                  # node kind classification
    tokens.ts                    # punctuation/operator extraction
    error-regions.ts             # ERROR/MISSING region discovery
    comments.ts                  # comment attachment policy
    protected-ranges.ts          # opaque string/template/error regions
  layout/
    doc.ts                       # Doc union and constructors
    builders.ts                  # group/indent/align helpers
    printer.ts                   # deterministic layout resolver
    width.ts                     # width and fit calculations
  rules/
    dispatch.ts                  # node kind -> rule
    program.ts
    statements.ts
    functions.ts
    expressions.ts
    operators.ts
    calls.ts
    chains.ts
    arrays.ts
    objects.ts
    strings.ts
    comments.ts
    blank-lines.ts
  strudel/
    composition-metadata.ts      # extensible composition function metadata
    mini-notation.ts             # protection helpers, not a mini parser
  range/
    boundaries.ts                # smallest safe enclosing syntax region
    range-formatter.ts           # range/partial formatting orchestration
  debug/
    inspect.ts                   # optional CST/Doc/decision dump

tests/
  unit/
  fixtures/
  idempotency/
  preservation/
  config/
  range/
  recovery/
  property/
  fuzz/
  helpers/

benchmarks/
  datasets/
  suites/
  baselines/
```

## Module responsibilities

| Module | Responsibility | Must not |
|---|---|---|
| `api` | Define stable public types and errors | Import LSP or editor types |
| `formatter` | Orchestrate parse, analysis, rules, layout, output | Contain node-specific formatting logic |
| `config` | Validate and resolve options | Silently coerce invalid values |
| `source` | Represent text and convert offsets | Parse or format syntax |
| `parser` | Load pinned parser and expose CST access | Edit generated parser artifacts or add grammar rules |
| `syntax` | Classify nodes and derive safe/unsafe regions | Emit final source text |
| `layout` | Represent and resolve layout | Know Strudel node kinds |
| `rules` | Convert supported CST nodes to `Doc` | Concatenate arbitrary final strings |
| `strudel` | Hold Strudel-specific metadata/protection | Hardcode function names throughout rules |
| `range` | Select safe formatting boundaries | Assume a character range is a syntax unit |
| `debug` | Explain formatter decisions | Change formatting output |

## Core interfaces

### Source document

```ts
export interface SourceDocument {
  readonly text: string;
  readonly utf16Length: number;

  // Metadata only; never used as a formatter offset.
  readonly utf8ByteLength: number;

  slice(startUtf16: number, endUtf16: number): string;

  lineStartUtf16(row: number): number;
  lineEndUtf16(row: number): number;
  lineEndingForRow(row: number): "\n" | "\r\n";
  dominantLineEnding(): "\n" | "\r\n";
}
```

Phase 0 confirmed that the pinned Node Tree-sitter binding reports UTF-16 code-unit offsets. No byte/UTF-16 conversion layer is needed. See [`ADR-008`](DECISIONS.md).

### CST view

```ts
export interface SyntaxPosition {
  readonly row: number;
  readonly utf16Column: number;
}

export interface SourceSpan {
  readonly startUtf16: number;
  readonly endUtf16: number;
  readonly startPosition: SyntaxPosition;
  readonly endPosition: SyntaxPosition;
}

export interface CstNode {
  readonly kind: string;
  readonly named: boolean;
  readonly span: SourceSpan;
  readonly text: string;
  readonly isError: boolean;
  readonly isMissing: boolean;
  readonly hasError: boolean;

  field(name: string): CstNode | undefined;
  fieldAll(name: string): readonly CstNode[];
  children(): readonly CstNode[];
  namedChildren(): readonly CstNode[];
  childByFieldOrFallback(field: string, index?: number): CstNode | undefined;
}

export interface CstView {
  readonly root: CstNode;
  readonly source: SourceDocument;
  descendantForRange(startUtf16: number, endUtf16: number): CstNode | undefined;
  nodes(): Iterable<CstNode>;
}
```

The exact adapter method names are internal and may change after the Phase 0 parser spike.

### Protected and error regions

```ts
export type ProtectedReason =
  | "string-content"
  | "template-content"
  | "comment"
  | "parentheses"
  | "syntax-error"
  | "missing-syntax"
  | "unsupported-syntax"
  | "ignore-directive";

export interface ProtectedRegion {
  readonly span: SourceSpan;
  readonly reason: ProtectedReason;
  readonly originalText: string;
}
```

### Formatting context

Internal rules receive one context object:

```ts
export interface RuleContext {
  readonly config: ResolvedFormatConfig;
  readonly source: SourceDocument;
  readonly cst: CstView;
  readonly protectedRanges: ReadonlyMap<number, ProtectedRegion>;
  readonly comments: CommentAttachmentTable;
  readonly metadata: SemanticMetadata; // defaults to an empty object
  readonly diagnostics: DiagnosticSink;
}
```

`protectedRanges` is keyed by `startUtf16`. Comment attachments are keyed by the `startUtf16` of the syntax node they describe:

```ts
export interface CommentAttachment {
  readonly comment: CstNode;
  readonly owner?: CstNode;
  readonly placement: "leading" | "trailing" | "detached";
}

export type CommentAttachmentTable = ReadonlyMap<
  number,
  readonly CommentAttachment[]
>;

export interface DiagnosticSink {
  add(diagnostic: FormatDiagnostic): void;
}
```

`DiagnosticSink` collects diagnostics without writing output text. A rule that cannot safely format a node returns `verbatim(node)` and optionally emits a diagnostic.

### Document representation

```ts
export type Doc =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "line"; readonly kind: "soft" | "hard" | "empty" }
  | { readonly type: "concat"; readonly parts: readonly Doc[] }
  | {
      readonly type: "group";
      readonly contents: Doc;
      readonly breakParent?: boolean;
      readonly id?: string;
    }
  | { readonly type: "indent"; readonly contents: Doc }
  | { readonly type: "align"; readonly spaces: number; readonly contents: Doc }
  | {
      readonly type: "ifBreak";
      readonly broken: Doc;
      readonly flat: Doc;
      readonly groupId?: string;
    }
  | { readonly type: "lineSuffix"; readonly contents: Doc }
  | { readonly type: "lineSuffixBoundary" }
  | { readonly type: "verbatim"; readonly text: string };
```

Builders should provide `text`, `softline`, `hardline`, `concat`, `group`, `indent`, `align`, `ifBreak`, `lineSuffix`, and `verbatim`. Rules use builders rather than constructing objects manually.

### Rule signature

```ts
export type FormatRule = (node: CstNode, context: RuleContext) => Doc;

export interface RuleDispatch {
  ruleFor(node: CstNode): FormatRule | undefined;
}
```

Unknown node kinds return `undefined`; the dispatcher emits verbatim source and records an `UNSUPPORTED_SYNTAX` warning with the node's UTF-16 span. Unknown syntax must never be dropped. See [`ADR-010`](DECISIONS.md).

## Parser node mapping

The mapping below is based on external parser research against the grammar's documented CST API. It must be revalidated against the pinned package before implementation.

| Parser node / field | Formatter module |
|---|---|
| `source_file` | `rules/program.ts` |
| `expression_statement`, `labeled_statement`, `return_statement`, `try_statement`, `block` | `rules/statements.ts` |
| `variable_declaration`, `variable_declarator`, `function_declaration`, `formal_parameters` | `rules/statements.ts`, `rules/functions.ts` |
| `call_expression`, `arguments` | `rules/calls.ts`, `rules/chains.ts` |
| `member_expression`, `subscript_expression` | `rules/chains.ts`, `rules/expressions.ts` |
| `binary_expression`, `unary_expression`, `assignment_expression`, `conditional_expression`, `await_expression` | `rules/operators.ts`, `rules/expressions.ts` |
| `arrow_function`, `new_expression`, `tagged_template_expression`, `parenthesized_expression` | `rules/expressions.ts` |
| `array`, `array_pattern`, `assignment_pattern` | `rules/arrays.ts` |
| `object`, `pair`, `computed_property_name`, `spread_element` | `rules/objects.ts` |
| `string`, `number`, `identifier` | `rules/expressions.ts`, `strudel/mini-notation.ts` |
| `template_string`, `template_substitution` | `rules/strings.ts` |
| `comment` | `rules/comments.ts` |
| `import_declaration`, `named_imports`, `import_specifier`, `export_declaration` | `rules/statements.ts` |
| `ERROR`, `MISSING` nodes | `syntax/error-regions.ts`, `range/range-formatter.ts` |

`chained_method` and `method_call` names appeared in older documented CST versions. Current research indicates chains are represented by nested `call_expression` and `member_expression` nodes. The adapter must not rely on either naming assumption until the pinned version is probed.

`rules/chains.ts` exposes `readChainView(node, source)`, which converts those nested nodes into a receiver plus source-ordered `ChainStep` values. Each step keeps its exact gap, selector, verbatim text, and UTF-16 span; a view is rejected unless receiver, gaps, and steps reconstruct the node text exactly. This view is consumed by later `chainStyle` rules and does not itself emit `Doc`.

## Test placement

| Module area | Primary tests |
|---|---|
| `source` | unit tests for offsets, Unicode, CRLF, slicing |
| `parser` | parser contract tests using pinned node kinds/fields |
| `layout` | golden tests with synthetic `Doc` trees |
| `rules` | unit tests and fixture corpus |
| `strudel` | preservation tests for patterns, strings, templates |
| `range` | boundary and partial-format tests |
| `formatter` | idempotency, determinism, diagnostics, public API tests |
