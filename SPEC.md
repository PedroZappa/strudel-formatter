# Strudel Formatter — Implementation Specification

**Document:** `SPEC.md`  
**Component:** Strudel Formatter  
**Project:** Strudel LSP Server  
**Status:** Proposed — Authoritative Implementation Specification  
**Implementation language:** TypeScript  
**Runtime:** Node.js  
**Parser dependency:** `tree-sitter-strudel`  
**Target:** Strudel live-coding language  
**Integration:** Standalone formatter module with LSP support

---

# 1. Project Overview

## 1.1 Purpose

Develop a production-quality, syntax-aware formatter for the Strudel live-coding language.

The formatter must provide consistent, predictable, configurable and semantically safe formatting of Strudel source code.

It must understand the syntactic and semantic characteristics of Strudel, including:

- JavaScript-based expressions.
- Strudel-specific functions and patterns.
- Mini-notation.
- Nested pattern expressions.
- Method chaining.
- Function composition.
- Comments and documentation.
- Multiline musical expressions.
- Embedded expressions and template literals.
- Complex combinations of JavaScript and Strudel syntax.

The formatter must produce readable and structurally consistent source code without changing the intended musical behaviour of the original program.

It must work independently of any editor or LSP transport implementation.

## 1.2 Primary objectives

The implementation must:

1. Provide deterministic formatting.
2. Preserve program semantics.
3. Preserve comments and meaningful source constructs.
4. Understand Strudel syntax rather than relying on textual heuristics.
5. Support configurable formatting conventions.
6. Handle incomplete and syntactically invalid code gracefully.
7. Provide full-document formatting.
8. Support range formatting.
9. Support format-on-save through LSP integration.
10. Provide predictable and stable formatting output.
11. Scale to large Strudel compositions.
12. Include comprehensive tests and performance benchmarks.
13. Support future Strudel language evolution without requiring architectural redesign.

## 1.3 Non-goals

The formatter is not responsible for:

- Executing Strudel code.
- Generating or modifying musical patterns.
- Optimizing musical expressions.
- Changing function calls or expression ordering.
- Inferring user intentions to repair broken code.
- Performing semantic refactoring.
- Managing audio playback.
- Implementing editor-specific formatting interfaces.
- Replacing the parser.
- Implementing a complete JavaScript formatter independently.

The formatter must not behave as a code optimizer or refactoring engine.

Formatting and transformation must remain separate responsibilities.

---

# 2. Architectural Principles

## 2.1 Independent module

The formatter must be implemented as an independent module within the Strudel language tooling architecture.

It must not depend on the LSP server or editor-specific functionality.

Proposed architecture:

```text
strudel-lsp-server/
│
├── packages/
│   ├── parser/
│   │   └── tree-sitter-strudel integration
│   │
│   ├── syntax/
│   │   └── shared syntax abstractions
│   │
│   ├── semantic/
│   │   └── Strudel semantic analysis
│   │
│   ├── formatter/
│   │   ├── src/
│   │   ├── tests/
│   │   └── benchmarks/
│   │
│   └── lsp/
│       └── LSP protocol integration
│
├── tests/
├── benchmarks/
└── package.json
```

This is a conceptual module layout. The implementation must follow the actual repository architecture where appropriate.

Do not create redundant packages or duplicate functionality that already exists.

## 2.2 Dependency boundaries

The formatter may depend on:

- The shared syntax infrastructure.
- The Tree-sitter Strudel parser.
- Shared source-document utilities.
- Shared configuration infrastructure.
- Strudel-specific syntax and semantic metadata where necessary.

The formatter must not depend on:

- LSP protocol implementations.
- Neovim APIs.
- VS Code APIs.
- Editor-specific configuration systems.
- Audio engines.
- Runtime execution of Strudel code.

The LSP must depend on the formatter, not the other way around.

## 2.3 Parser integration

The formatter must reuse the independently maintained `tree-sitter-strudel` npm package.

It must not:

- Copy generated parser files into the LSP repository.
- Maintain a second Strudel grammar.
- Duplicate syntax definitions.
- Couple formatter releases to parser releases unnecessarily.

The parser integration must use a stable, documented interface.

Before implementation, investigate the parser package's licensing and compatibility requirements.

If the parser does not expose sufficient syntax information for reliable formatting, document the missing capabilities and propose changes to the parser project rather than silently implementing an alternative grammar.

## 2.4 Syntax-aware architecture

Regex-based formatting must not be used as the primary formatting mechanism.

The formatter must use a syntax-aware pipeline:

```text
Source Code
    |
    v
Source Document
    |
    v
Tree-sitter Parser
    |
    v
Concrete Syntax Tree
    |
    v
Syntax Normalization
    |
    v
Formatting Analysis
    |
    v
Document Layout Representation
    |
    v
Layout Resolution
    |
    v
Formatted Source
```

The formatter must retain access to original source ranges and token positions throughout the process.

---

# 3. Formatting Engine

## 3.1 Core design

Implement a document-based formatting engine inspired by modern syntax-aware formatters.

The engine must separate:

1. Syntax analysis.
2. Formatting decisions.
3. Document representation.
4. Layout resolution.
5. Output generation.

The formatter must not directly concatenate arbitrary strings while traversing the syntax tree.

Instead, it must generate an intermediate document representation.

## 3.2 Document representation

Implement an internal document-layout model supporting at least:

- Text.
- Soft line breaks.
- Hard line breaks.
- Optional line breaks.
- Indentation.
- Alignment.
- Grouping.
- Nested groups.
- Conditional breaks.
- Line suffixes.
- Line suffix boundaries.
- Empty lines.
- Break propagation.
- Source-preserving regions.

Conceptual representation:

```typescript
type Doc =
  | TextDoc
  | LineDoc
  | ConcatDoc
  | GroupDoc
  | IndentDoc
  | AlignDoc
  | IfBreakDoc
  | LineSuffixDoc;
```

The exact representation is an implementation decision.

The implementation must prioritize predictable output, efficient rendering and maintainability.

## 3.3 Grouping

Groups must allow the formatter to decide whether an expression fits on one line or should be expanded.

For example:

```javascript
note("c3 e3 g3").s("sawtooth").gain(0.7)
```

May remain on one line when it fits the configured width.

A longer expression may be expanded:

```javascript
note("c3 e3 g3")
  .s("sawtooth")
  .gain(0.7)
  .lpf(1200)
  .room(0.3)
```

The formatter must make these decisions consistently.

## 3.4 Layout resolution

The layout engine must:

- Calculate remaining available width.
- Resolve nested groups.
- Select appropriate line-breaking strategies.
- Respect indentation.
- Handle deeply nested expressions.
- Avoid excessive lookahead.
- Produce deterministic results.

The implementation must avoid pathological layout-resolution complexity.

---

# 4. Syntax and Language Understanding

## 4.1 General syntax

The formatter must understand the syntax represented by the Strudel parser.

This includes:

- Identifiers.
- Literals.
- Strings.
- Numbers.
- Arrays.
- Objects.
- Function declarations.
- Function calls.
- Arrow functions.
- Parenthesized expressions.
- Unary expressions.
- Binary expressions.
- Conditional expressions.
- Assignment expressions.
- Member expressions.
- Computed member access.
- Template literals.
- Tagged template literals.
- Import and export statements where supported.
- Comments.
- Blocks.
- Nested expressions.

The formatter must not assume that all JavaScript syntax is valid or relevant in every Strudel execution environment.

It must format supported syntax without inventing unsupported language constructs.

## 4.2 Strudel-specific syntax

The formatter must recognize Strudel-specific usage patterns.

Examples include:

```javascript
s("bd sd")
```

```javascript
note("c3 e3 g3").sound("sawtooth")
```

```javascript
stack(
  s("bd*4"),
  s("hh*8"),
  note("c3 e3 g3")
)
```

```javascript
cat(
  s("bd sd"),
  s("hh hh")
)
```

The formatter must recognize these as ordinary syntactic expressions with Strudel-specific formatting considerations.

Strudel-specific formatting rules must be driven by explicit syntax or semantic information, not arbitrary function-name matching wherever possible.

## 4.3 Mini-notation

Mini-notation is a critical part of Strudel formatting.

The formatter must treat mini-notation as an embedded language with its own formatting and preservation rules.

It must recognize that strings may contain:

- Sequences.
- Subdivision.
- Nested patterns.
- Alternation.
- Random selection.
- Polymetric structures.
- Euclidean patterns.
- Repetition.
- Elongation.
- Probability-related notation.
- Timing-related notation.
- Embedded expressions where supported.

Examples:

```javascript
s("bd ~ sd ~")
```

```javascript
s("[bd sd] [hh hh]")
```

```javascript
s("<bd sd> hh*4")
```

```javascript
s("bd(3,8)")
```

### Mini-notation formatting requirements

The formatter must:

1. Preserve all meaningful mini-notation characters.
2. Preserve token ordering.
3. Preserve whitespace when whitespace affects interpretation.
4. Never normalize pattern syntax without explicit proof that the transformation is semantics-preserving.
5. Avoid applying ordinary JavaScript whitespace rules inside pattern strings.
6. Preserve escaped characters.
7. Preserve string delimiters according to the configured quote policy, where safe.
8. Avoid changing string contents merely to achieve a visual formatting preference.

Mini-notation must be treated as opaque source content by default.

A dedicated mini-notation parser may provide additional structural information in the future.

If a mini-notation parser is available, the formatter may use it for validation and structural understanding, but must not modify the musical structure.

### String preservation

The default behaviour must preserve the contents of all string literals exactly.

For example:

```javascript
s("[bd sd] ~ [hh*4]")
```

Must never be transformed into a different musical pattern.

---

# 5. Formatting Rules

## 5.1 Whitespace

The formatter must normalize whitespace outside protected syntax regions.

It must handle:

- Spaces around operators.
- Spaces after commas.
- Spaces around assignments.
- Spaces around binary expressions.
- Spaces around arrow functions.
- Spaces inside object literals.
- Spaces between keywords and expressions.
- Spaces around ternary operators.
- Spaces between chained expressions.
- Spaces around function parameters.

The formatter must distinguish syntactically meaningful whitespace from insignificant whitespace.

## 5.2 Indentation

Support configurable indentation.

Options:

- Spaces.
- Tabs.
- Configurable indentation width.

Default:

```json
{
  "useTabs": false,
  "tabWidth": 2
}
```

Indentation must be consistent across:

- Function bodies.
- Nested calls.
- Arrays.
- Objects.
- Blocks.
- Multiline expressions.
- Chained expressions.
- Nested Strudel patterns.

## 5.3 Line width

Support configurable maximum line width.

Default:

```json
{
  "printWidth": 100
}
```

The formatter should attempt to keep expressions within the configured width.

It must not sacrifice readability or semantic preservation to satisfy the width constraint.

Some expressions may legitimately exceed the configured width, particularly protected string literals and indivisible syntax constructs.

## 5.4 Function calls

Support consistent function-call formatting.

Single-line example:

```javascript
stack(s("bd"), s("hh"))
```

Multiline example:

```javascript
stack(
  s("bd"),
  s("hh"),
  note("c3 e3 g3")
)
```

The formatter must choose layouts based on available width and structural complexity.

## 5.5 Arrays

Support configurable array formatting.

Examples:

```javascript
const notes = ["c3", "e3", "g3"]
```

```javascript
const notes = [
  "c3",
  "e3",
  "g3",
]
```

Trailing comma policy must be configurable.

## 5.6 Objects

Support consistent object formatting.

```javascript
const pattern = {
  sound: "bd",
  gain: 0.8,
  speed: 1.2,
}
```

The formatter must support nested objects, methods, computed properties and multiline values where permitted by the parser.

## 5.7 Method chaining

Method chaining is particularly important for Strudel.

The formatter must provide configurable chain formatting.

Example:

```javascript
note("c3 e3 g3")
  .sound("sawtooth")
  .gain(0.7)
  .lpf(1200)
  .room(0.3)
```

Requirements:

- Preserve chain ordering.
- Support multiline chains.
- Support nested chains.
- Support chains inside function arguments.
- Support chains inside arrays and objects.
- Support parenthesized chains.
- Avoid unnecessary line breaks.
- Keep chain indentation consistent.

Provide an option controlling whether chains are broken onto separate lines.

## 5.8 Comments

Comments must be preserved.

Support:

- Single-line comments.
- Multiline comments.
- Documentation comments.
- Comments between expressions.
- Comments inside function arguments.
- Comments inside blocks.
- Comments adjacent to method chains.

The formatter must preserve the relationship between comments and the syntax they describe.

It must not silently discard comments or move them to unrelated locations.

Comment placement must be deterministic.

## 5.9 Blank lines

Support configurable blank-line policies.

The formatter should:

- Avoid unnecessary consecutive blank lines.
- Preserve intentional separation between top-level sections where possible.
- Keep related expressions visually grouped.
- Separate independent declarations where appropriate.
- Preserve meaningful comment grouping.

The formatter must not collapse all user-authored blank lines indiscriminately.

## 5.10 Parentheses

The formatter must preserve parentheses by default.

It may normalize whitespace around parentheses.

It must not remove redundant parentheses unless an explicit, independently tested transformation policy is introduced.

Formatting must not become refactoring.

## 5.11 Quotes

Support configurable quote styles:

- Preserve existing quotes.
- Prefer single quotes.
- Prefer double quotes.

Default:

```json
{
  "singleQuote": false
}
```

Quote conversion must be semantics-aware.

It must correctly handle:

- Escaped characters.
- Backslashes.
- Embedded quotes.
- Template literals.
- Tagged templates.
- Multiline strings.

Mini-notation strings must receive special protection.

If changing a quote would require changing string contents, preserve the original delimiter.

---

# 6. Strudel-Specific Formatting Behaviour

## 6.1 Musical expression preservation

Musical behaviour must be treated as a protected invariant.

The formatter must never intentionally modify:

- Pattern contents.
- Pattern ordering.
- Function arguments.
- Function execution order.
- Numeric values.
- Timing-related expressions.
- Randomization expressions.
- Probability expressions.
- Pattern composition.
- Method-chain ordering.

Formatting must only modify syntax and whitespace that are proven insignificant.

## 6.2 Nested patterns

Nested Strudel expressions must be formatted structurally.

Example:

```javascript
stack(
  s("[bd bd] [~ bd]"),
  s("hh*8"),
  note("<c3 e3 g3>")
)
```

The formatter must preserve the pattern strings while formatting the surrounding expression.

## 6.3 Composition functions

Recognize common composition structures such as:

- `stack`
- `cat`
- `sequence`
- `arrange`
- `slowcat`
- `timeCat`
- `polymeter`
- `layer`
- `pure`
- `silence`

This list must be treated as extensible language metadata, not hardcoded assumptions throughout the formatter.

These functions may receive specialized layout rules where justified.

The formatter must still work correctly with unknown or user-defined functions.

## 6.4 Live-coding readability

Strudel is a live-coding environment.

The formatter should prioritize:

- Fast visual scanning.
- Clear separation of musical layers.
- Readable nested patterns.
- Consistent expression grouping.
- Minimal unnecessary vertical expansion.
- Preservation of intentional source organization.

Formatting must not turn compact live-coding expressions into excessively verbose code.

Provide configuration to control the balance between compact and expanded layouts.

---

# 7. Configuration System

## 7.1 Configuration interface

Expose a strongly typed configuration interface.

Conceptual example:

```typescript
interface FormatConfig {
  tabWidth: number;
  useTabs: boolean;
  printWidth: number;

  singleQuote: boolean;
  quoteStyle: "preserve" | "single" | "double";

  semi: boolean;
  trailingComma:
    | "none"
    | "es5"
    | "all";

  bracketSpacing: boolean;
  bracketSameLine: boolean;

  arrowParens:
    | "always"
    | "avoid";

  endOfLine:
    | "lf"
    | "crlf"
    | "auto";

  chainStyle:
    | "preserve"
    | "leading-dot"
    | "compact";

  multilineCalls:
    | "auto"
    | "always"
    | "never";

  blankLines: {
    maxConsecutive: number;
    preserveTopLevel: boolean;
  };

  miniNotation: {
    preserveContent: boolean;
  };
}
```

This is a conceptual initial schema, not a restriction on the final implementation.

The implementation must document every option and its default.

## 7.2 Default configuration

The initial default configuration should favor predictable, conservative formatting.

```json
{
  "tabWidth": 2,
  "useTabs": false,
  "printWidth": 100,
  "singleQuote": false,
  "quoteStyle": "preserve",
  "semi": false,
  "trailingComma": "all",
  "bracketSpacing": true,
  "bracketSameLine": false,
  "arrowParens": "always",
  "endOfLine": "auto",
  "chainStyle": "leading-dot",
  "multilineCalls": "auto",
  "blankLines": {
    "maxConsecutive": 2,
    "preserveTopLevel": true
  },
  "miniNotation": {
    "preserveContent": true
  }
}
```

The implementation must validate configuration values.

Invalid configuration must produce explicit errors rather than silently falling back to unexpected behaviour.

## 7.3 Configuration sources

The formatter must support configuration supplied programmatically.

LSP integration must support editor-provided configuration through the LSP configuration mechanism.

Configuration precedence:

1. Explicit formatting request configuration.
2. Document-specific configuration.
3. Workspace configuration.
4. Default configuration.

The exact resolution mechanism must be documented.

## 7.4 Configuration validation

Validate:

- Numeric ranges.
- Enum values.
- Boolean values.
- Nested object structures.
- Unknown options according to the documented strictness policy.

Do not allow invalid values to reach the formatting engine.

---

# 8. Public API

## 8.1 Main API

Expose a standalone formatter API.

Conceptual interface:

```typescript
interface Formatter {
  format(
    source: string,
    options?: FormatConfig
  ): FormatResult;

  formatRange(
    source: string,
    range: SourceRange,
    options?: FormatConfig
  ): FormatResult;

  check(
    source: string,
    options?: FormatConfig
  ): FormatCheckResult;
}
```

## 8.2 Result types

```typescript
interface FormatResult {
  formatted: string;

  changed: boolean;

  diagnostics: FormatDiagnostic[];

  metadata: {
    durationMs?: number;
    parserErrors: number;
    partial: boolean;
  };
}
```

The exact result structure may evolve.

The public API must distinguish:

- Successful formatting.
- Formatting with recoverable syntax errors.
- Partial formatting.
- Invalid configuration.
- Internal formatter failures.

Do not swallow exceptions or silently return corrupted output.

## 8.3 Idempotency

Formatting must be idempotent.

For any supported input:

```typescript
format(format(source)) === format(source)
```

The formatter must produce stable output after the first formatting pass.

Idempotency must be tested extensively.

## 8.4 Determinism

Given identical:

- Source.
- Configuration.
- Parser version.
- Formatter version.

The formatter must produce identical output.

No formatting decision may depend on execution timing, randomness or environmental state.

---

# 9. Error Recovery and Incomplete Source

## 9.1 Live-coding requirements

Strudel users frequently edit incomplete expressions.

The formatter must account for this.

Examples:

```javascript
s("bd
```

```javascript
stack(
  s("bd"),
  s(
```

```javascript
note("c3 e3").sound(
```

The formatter must not crash or corrupt the source.

## 9.2 Parser errors

When the parser reports syntax errors:

1. Identify error regions.
2. Identify recoverable syntax structures.
3. Determine whether formatting can safely proceed.
4. Preserve uncertain source regions.
5. Format unaffected regions where possible.
6. Report diagnostics when appropriate.

The formatter must not invent missing syntax or attempt automatic syntax repair.

## 9.3 Conservative formatting

When syntax is ambiguous, preservation takes priority over normalization.

The formatter must be able to leave uncertain regions unchanged.

A partially formatted document is preferable to a syntactically or musically corrupted document.

## 9.4 Error policies

Support at least:

- `strict`: refuse formatting when unsafe syntax errors are detected.
- `safe`: format recoverable regions and preserve unsafe regions.
- `best-effort`: attempt formatting wherever possible while reporting uncertainty.

The default must be `safe`.

---

# 10. Range Formatting

## 10.1 Requirements

Implement formatting of selected source ranges.

The formatter must support the equivalent of an LSP range-formatting request.

## 10.2 Range boundaries

The formatter must:

- Respect requested source ranges.
- Expand formatting to syntactically necessary boundaries when required.
- Avoid corrupting surrounding expressions.
- Preserve content outside the affected range.
- Handle ranges intersecting multiline expressions.
- Handle ranges containing comments.
- Handle incomplete syntax.

## 10.3 Boundary policy

Range formatting must not assume that arbitrary character ranges are independent syntax units.

The formatter should identify the smallest safe enclosing syntax region.

When safe formatting cannot be performed without modifying unrelated source, return no edits or an explicit diagnostic.

## 10.4 Selection formatting

Where supported by the LSP client, selection formatting should use the same underlying range-formatting engine.

Do not implement a separate formatting algorithm.

---

# 11. Additional Formatting Capabilities

The following capabilities should be supported through the formatter architecture and implemented according to the project roadmap.

## 11.1 Format-on-save

Expose formatting through the LSP standard document-formatting request.

Editors must be able to invoke formatting automatically when saving.

Format-on-save itself is an editor/client configuration, not a formatter responsibility.

## 11.2 Format-on-type

Investigate support for formatting after:

- Closing parentheses.
- Closing brackets.
- Closing braces.
- Newline insertion.
- Comma insertion.

This must be implemented conservatively.

It must not cause disruptive reformatting during live coding.

## 11.3 On-enter indentation

Support indentation calculation for new lines inside:

- Function calls.
- Blocks.
- Arrays.
- Objects.
- Nested expressions.
- Method chains.

This capability may share the formatting engine but must expose an appropriate lightweight API.

## 11.4 Embedded language formatting

Provide an extensible mechanism for embedded-language handling.

Initial priority:

1. JavaScript expressions.
2. Strudel mini-notation.
3. Template literals.
4. Future embedded languages.

Embedded-language support must not require rewriting the core formatting engine.

## 11.5 Ignore directives

Consider formatter control comments.

Potential syntax:

```javascript
// strudel-format-ignore
s("bd").gain(0.5)
```

And:

```javascript
// strudel-format-ignore-start

const pattern = stack(
  s("bd"),
  s("hh")
)

// strudel-format-ignore-end
```

These directives must be explicitly documented.

They must never be confused with ordinary comments.

If introduced, malformed or unmatched directives must produce predictable behaviour.

---

# 12. LSP Integration

## 12.1 Separation

The formatter implementation must remain independent of LSP.

The LSP layer is responsible only for:

- Receiving formatting requests.
- Resolving configuration.
- Obtaining the current document.
- Calling the formatter.
- Converting the result into LSP text edits.
- Returning the response.

## 12.2 Supported capabilities

Implement:

- `textDocument/formatting`
- `textDocument/rangeFormatting`

Consider:

- `textDocument/onTypeFormatting`

The LSP server must advertise only capabilities that are actually implemented.

## 12.3 Text edits

Prefer returning minimal, safe text edits where practical.

For full-document formatting, a single replacement edit is acceptable initially.

The architecture should permit future minimal-edit generation.

## 12.4 Document synchronization

Formatting must operate on the current synchronized document state.

It must not format stale source snapshots.

Concurrent document updates must not result in applying formatting edits to an outdated version.

## 12.5 Cancellation

Long-running formatting requests must respect cancellation where supported.

Cancellation must not leave the formatter in an inconsistent state.

---

# 13. Performance Requirements

Performance is a first-class architectural requirement.

The formatter must be benchmarked independently of the LSP server.

## 13.1 Performance objectives

The formatter should provide interactive performance for normal Strudel compositions.

Initial target budgets:

| Workload | Target |
|---|---:|
| Small document, up to 100 lines | P95 under 10 ms |
| Medium document, up to 1,000 lines | P95 under 50 ms |
| Large document, up to 5,000 lines | P95 under 200 ms |
| Very large document, up to 10,000 lines | P95 under 500 ms |

These are initial engineering targets, not guaranteed cross-platform limits.

Benchmarks must identify hardware, runtime, parser version and workload characteristics.

## 13.2 Statistical measurement

Track:

- P50 latency.
- P95 latency.
- P99 latency.
- Mean latency.
- Minimum latency.
- Maximum latency.
- Standard deviation.
- Throughput.
- Memory usage.

Do not rely exclusively on average execution time.

## 13.3 Benchmark workloads

Create representative benchmark datasets:

1. Small Strudel snippets.
2. Large compositions.
3. Deeply nested function calls.
4. Long method chains.
5. Large mini-notation strings.
6. Many independent patterns.
7. Large arrays and objects.
8. Comment-heavy source.
9. Incomplete source.
10. Syntax-error-heavy source.
11. Long multiline expressions.
12. Real-world Strudel compositions.

## 13.4 Performance regression detection

Implement benchmark regression monitoring.

The system must:

- Store benchmark results.
- Compare against previous baselines.
- Detect statistically meaningful regressions.
- Report percentile changes.
- Identify workload-specific regressions.
- Avoid treating insignificant noise as a regression.

Performance thresholds must be configurable.

## 13.5 Optimization constraints

Prefer:

- Single-pass processing where practical.
- Efficient source-range indexing.
- Reuse of parsed syntax trees.
- Avoiding unnecessary allocations.
- Efficient document representation.
- Avoiding repeated parsing.
- Bounded layout-resolution complexity.

Do not sacrifice correctness or maintainability for premature optimization.

---

# 14. Testing Strategy

Testing must be comprehensive and mandatory.

## 14.1 Unit tests

Test every formatting rule independently.

Coverage must include:

- Whitespace.
- Indentation.
- Operators.
- Function calls.
- Nested calls.
- Arrays.
- Objects.
- Strings.
- Quotes.
- Comments.
- Parentheses.
- Method chains.
- Blank lines.
- Line wrapping.
- Trailing commas.
- Template literals.
- Mini-notation preservation.

## 14.2 Snapshot tests

Create a comprehensive fixture corpus.

Each fixture must contain:

```text
input.strdl
expected.strdl
```

The test must compare the exact formatted output against the expected result.

Fixtures must cover both normal and pathological inputs.

## 14.3 Idempotency tests

Every fixture must satisfy:

```typescript
const once = format(input);
const twice = format(once);

expect(twice).toBe(once);
```

## 14.4 Semantic preservation tests

Formatting must not change the meaning of supported programs.

Use several complementary validation techniques:

- Parse original and formatted source.
- Compare normalized syntax structures.
- Compare semantic representations where available.
- Verify protected literal contents.
- Verify expression ordering.
- Verify function argument ordering.
- Verify mini-notation strings.

Where a semantic equivalence check cannot be established, the formatter must use conservative formatting.

## 14.5 Property-based testing

Implement property-based tests for:

- Idempotency.
- Determinism.
- Whitespace invariance.
- Syntax preservation.
- String preservation.
- Comment preservation.
- Range safety.
- Configuration validation.

Generate both valid and malformed Strudel source.

## 14.6 Fuzz testing

Fuzz:

- Nested expressions.
- Randomly generated ASTs where supported.
- Incomplete strings.
- Unbalanced brackets.
- Long method chains.
- Nested mini-notation.
- Escaped characters.
- Mixed comments.
- Unusual whitespace.
- Unicode characters.

The formatter must never crash on arbitrary input.

## 14.7 Regression tests

Every discovered formatting bug must receive a permanent regression test.

Regression tests must include the original source and expected output.

## 14.8 LSP integration tests

Test:

- Full-document formatting.
- Range formatting.
- Configuration propagation.
- Empty documents.
- Invalid syntax.
- Cancellation.
- Document synchronization.
- Multiple formatting requests.
- Unicode position handling.

---

# 15. Source Preservation and Correctness

This section defines mandatory invariants.

The formatter must:

1. Preserve all meaningful string contents.
2. Preserve mini-notation contents.
3. Preserve numeric values.
4. Preserve identifiers.
5. Preserve expression ordering.
6. Preserve function argument ordering.
7. Preserve comments.
8. Preserve template literal contents.
9. Preserve meaningful operators.
10. Preserve parentheses unless an explicit safe policy permits otherwise.
11. Preserve unsupported syntax rather than corrupting it.
12. Avoid introducing syntax errors.
13. Produce deterministic output.
14. Be idempotent.

The formatter must never silently discard source content.

When preservation cannot be guaranteed, it must prefer leaving the affected region unchanged.

---

# 16. Unicode and Line Endings

Support:

- UTF-8 source.
- Unicode identifiers where supported by the parser.
- Unicode string contents.
- Emoji and other Unicode characters.
- LF line endings.
- CRLF line endings.

The formatter must correctly handle differences between:

- UTF-8 byte offsets.
- Unicode code points.
- UTF-16 code units.
- LSP character positions.

The formatter's internal source-position model must be explicit.

LSP position conversion must be handled at the integration boundary.

Line-ending policy must support:

- Preserve existing style.
- Force LF.
- Force CRLF.

Mixed line endings must be handled deterministically.

---

# 17. Extensibility

The formatter must support future Strudel language development.

Potential future features include:

- More advanced mini-notation parsing.
- Specialized composition formatting.
- Formatting profiles.
- User-defined formatting rules.
- Embedded-language plugins.
- Advanced range formatting.
- Formatting diagnostics.
- Formatting explanations.
- Configurable pattern grouping.
- Formatting presets.
- Formatting for future Strudel syntax extensions.

The architecture must avoid hardcoding every Strudel function into the formatting engine.

Where specialized behaviour is required, use extensible metadata or rule registration.

However, avoid creating a generic plugin framework prematurely.

---

# 18. Formatting Profiles

Consider providing built-in profiles.

Initial candidates:

### Standard

Balanced formatting for everyday Strudel development.

### Compact

Prioritizes shorter expressions and minimal vertical expansion.

### Expanded

Prioritizes explicit multiline structures and visual separation.

### Preserve

Makes the smallest possible formatting changes while normalizing clearly insignificant whitespace.

Profiles must be implemented as configuration presets.

They must not create separate formatting engines.

The standard profile must be the default.

---

# 19. Developer Experience

## 19.1 Documentation

Provide documentation covering:

- Architecture.
- Public API.
- Configuration options.
- Default formatting rules.
- Mini-notation preservation.
- Error handling.
- Range formatting.
- LSP integration.
- Performance characteristics.
- Testing methodology.
- Known limitations.

## 19.2 Debugging

Provide an optional diagnostic mode that exposes:

- Parsed syntax structure.
- Formatting decisions.
- Document-layout representation.
- Line-breaking decisions.
- Preserved source regions.
- Syntax recovery regions.
- Formatting diagnostics.

Debugging must not affect normal formatting behaviour.

## 19.3 CLI

Consider a standalone formatter CLI.

Potential interface:

```bash
strudel-format file.strdl
```

```bash
strudel-format --write file.strdl
```

```bash
strudel-format --check file.strdl
```

```bash
strudel-format --config strudel-format.json file.strdl
```

The CLI must reuse the same public formatter API.

It must not implement independent formatting behaviour.

---

# 20. Security and Robustness

The formatter must treat source code as untrusted input.

Requirements:

- No execution of formatted code.
- No evaluation of user expressions.
- No filesystem access outside explicitly authorized CLI operations.
- No network access.
- Bounded resource consumption where practical.
- Protection against pathological nesting.
- Graceful handling of oversized documents.
- No unhandled parser failures.
- No uncontrolled recursive processing.
- Explicit error reporting.

The formatter must never require executing Strudel code to determine formatting.

---

# 21. Implementation Roadmap

Implementation must follow incremental milestones.

## Phase 0 — Research and Architecture

Objectives:

- Inspect the existing repository architecture.
- Inspect `tree-sitter-strudel` integration.
- Verify parser API capabilities.
- Investigate licensing and dependency compatibility.
- Identify syntax-tree limitations.
- Define source-position handling.
- Finalize formatter public interfaces.
- Establish initial benchmark datasets.

Deliverables:

- Architecture document.
- Parser integration report.
- Initial API definitions.
- Benchmark baseline.
- Identified implementation risks.

## Phase 1 — Core Formatting Infrastructure

Implement:

- Source document abstraction.
- Parser integration.
- Syntax traversal.
- Document-layout representation.
- Layout resolver.
- Output generation.
- Configuration validation.
- Error handling.

Acceptance criteria:

- Deterministic output.
- Basic idempotency.
- No source corruption.
- Unit tests for core infrastructure.

## Phase 2 — Fundamental Formatting

Implement:

- Whitespace normalization.
- Indentation.
- Operators.
- Function calls.
- Parentheses.
- Arrays.
- Objects.
- String preservation.
- Comments.
- Blank lines.
- Line wrapping.

Acceptance criteria:

- Comprehensive fixture corpus.
- Idempotency across fixtures.
- Syntax preservation.
- Initial performance targets.

## Phase 3 — Strudel-Specific Formatting

Implement:

- Method chains.
- Composition functions.
- Nested patterns.
- Mini-notation protection.
- Complex musical expressions.
- Template literal handling.
- Strudel-specific layout metadata.

Acceptance criteria:

- Representative real-world Strudel code formats correctly.
- No musical pattern content is modified.
- Complex compositions remain readable.
- Unknown functions remain supported.

## Phase 4 — Advanced Formatting

Implement:

- Range formatting.
- Partial formatting.
- Error recovery.
- Ignore directives.
- Formatting profiles.
- Advanced line-breaking strategies.

Acceptance criteria:

- Safe range boundaries.
- Robust malformed-source handling.
- No modification of unrelated source regions.

## Phase 5 — LSP Integration

Implement:

- Document formatting.
- Range formatting.
- Configuration synchronization.
- Text edit generation.
- Cancellation support.
- Document synchronization.

Acceptance criteria:

- Correct LSP capability advertisement.
- Successful integration with Neovim.
- Correct formatting of current document versions.
- No editor-specific logic inside the formatter.

## Phase 6 — Performance and Reliability

Implement:

- Comprehensive benchmarks.
- Performance regression monitoring.
- Fuzz testing.
- Property-based testing.
- Memory profiling.
- Large-document testing.

Acceptance criteria:

- Performance targets met or deviations documented.
- No known crash-inducing input.
- No critical correctness regressions.
- Stable benchmark baselines.

## Phase 7 — Release Readiness

Deliver:

- Complete API documentation.
- Configuration reference.
- Formatting specification.
- Test corpus.
- Benchmark report.
- LSP integration documentation.
- Known limitations.
- Versioned formatter release.

---

# 22. Acceptance Criteria

The formatter is considered production-ready only when all mandatory requirements are satisfied.

| Category | Requirement |
|---|---|
| Architecture | Independent formatter module |
| Parser | Reuses independent Strudel parser |
| Syntax | Syntax-aware formatting |
| Layout | Document-based layout engine |
| Semantics | No intentional musical behaviour changes |
| Mini-notation | Protected content preservation |
| Comments | Reliable preservation |
| Configuration | Typed and validated |
| Formatting | Full-document formatting |
| Range | Safe range formatting |
| Recovery | Handles incomplete code |
| Determinism | Identical input produces identical output |
| Idempotency | Repeated formatting produces no further changes |
| LSP | Standard formatting integration |
| Performance | Percentile-based benchmarks |
| Testing | Unit, integration, property and fuzz tests |
| Reliability | No known critical corruption or crash defects |
| Documentation | Complete public API and configuration reference |

---

# 23. Mandatory Engineering Rules

The implementation must follow these rules:

1. Correctness takes priority over formatting aggressiveness.
2. Musical semantics must never be sacrificed for stylistic consistency.
3. Use the existing parser rather than duplicating grammar functionality.
4. Keep formatting independent of LSP transport.
5. Avoid regex-based formatting as the primary mechanism.
6. Prefer explicit syntax rules over heuristics.
7. Preserve unsupported or ambiguous syntax.
8. Never silently swallow errors.
9. Do not execute user code.
10. Avoid unnecessary dependencies.
11. Avoid premature abstraction.
12. Keep public interfaces small and documented.
13. Maintain comprehensive automated tests.
14. Benchmark performance from the beginning.
15. Track P50, P95 and P99 latency.
16. Every formatting bug must receive a regression test.
17. Do not introduce unrelated changes to the LSP or parser.
18. Do not duplicate existing shared infrastructure.
19. Document assumptions and limitations.
20. Do not declare a feature complete without meeting its acceptance criteria.

---

# 24. Final Architectural Decision

The Strudel Formatter is an independent language service within the Strudel LSP ecosystem.

It must be built on top of the existing Strudel syntax infrastructure and expose a stable programmatic API.

Its internal architecture must separate parsing, syntax analysis, formatting decisions, document-layout generation and output rendering.

The formatter must understand the distinction between ordinary JavaScript syntax and Strudel-specific musical structures.

Its most important invariant is that formatting must never change the intended musical behaviour of a composition.

**The formatter is a source-code presentation tool, not a code transformation or musical optimization engine.**

Production readiness requires correctness, deterministic behaviour, idempotency, robust error recovery, comprehensive testing and measured performance.
