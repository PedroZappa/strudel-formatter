# Configuration

**Status:** Defaults, validation, and profile presets are implemented through Phase 4. Defaults follow `SPEC.md` section 7 unless noted.

## Type

```ts
export interface FormatConfig {
  tabWidth: number;
  useTabs: boolean;
  printWidth: number;

  quoteStyle: "preserve" | "single" | "double";

  semi: boolean;
  trailingComma: "none" | "es5" | "all";
  bracketSpacing: boolean;
  bracketSameLine: boolean;
  arrowParens: "always" | "avoid";
  endOfLine: "lf" | "crlf" | "auto";

  chainStyle: "preserve" | "leading-dot" | "compact";
  multilineCalls: "auto" | "always" | "never";

  blankLines: {
    maxConsecutive: number;
    preserveTopLevel: boolean;
  };

  miniNotation: {
    preserveContent: true;
  };

  errorPolicy: "strict" | "safe" | "best-effort";

  profile: "standard" | "compact" | "expanded" | "preserve";
}

export type PartialFormatConfig = Partial<
  Omit<FormatConfig, "blankLines" | "miniNotation">
> & {
  blankLines?: Partial<FormatConfig["blankLines"]>;
  miniNotation?: Partial<FormatConfig["miniNotation"]>;
};
```

Public formatter options use `PartialFormatConfig`, so nested objects may contain only overridden fields. Values that satisfy `Partial<FormatConfig>` remain valid. Runtime validation still rejects unknown fields and invalid values.

## Default configuration

```json
{
  "tabWidth": 2,
  "useTabs": false,
  "printWidth": 100,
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
  },
  "errorPolicy": "safe",
  "profile": "standard"
}
```

## Option reference

| Option | Default | Meaning |
|---|---:|---|
| `tabWidth` | `2` | Spaces per indentation level when `useTabs` is false. Valid range: 1–16. |
| `useTabs` | `false` | Use tab characters for indentation. `tabWidth` still affects width calculations. |
| `printWidth` | `100` | Target maximum line width. Valid range: 20–1000. Protected content may exceed it. |
| `quoteStyle` | `"preserve"` | String delimiter policy. `single`/`double` convert only when semantics-preserving. |
| `semi` | `false` | Add semicolons where grammar permits. |
| `trailingComma` | `"all"` | Trailing comma policy for multiline lists and parameters. |
| `bracketSpacing` | `true` | Spaces inside object literals. |
| `bracketSameLine` | `false` | Place a multiline call/container closing bracket on the last content line. |
| `arrowParens` | `"always"` | Parentheses around arrow parameters when grammar permits. |
| `endOfLine` | `"auto"` | Preserve dominant style, or force LF/CRLF. |
| `chainStyle` | `"leading-dot"` | Multiline method-chain style. `preserve` keeps user-authored breaking where safe. |
| `multilineCalls` | `"auto"` | Break calls based on fit; `always`/`never` bias the layout decision. |
| `blankLines.maxConsecutive` | `2` | Maximum consecutive blank lines outside protected regions. |
| `blankLines.preserveTopLevel` | `true` | Preserve intentional separation between top-level sections. |
| `miniNotation.preserveContent` | `true` | Protect pattern content. Only `true` is accepted in v1. |
| `errorPolicy` | `"safe"` | How to format invalid/incomplete source. |
| `profile` | `"standard"` | Named preset applied before explicit overrides. |

### Note on `singleQuote`

`SPEC.md` includes both `singleQuote` and `quoteStyle`. This implementation uses `quoteStyle` as the authoritative option because it subsumes the boolean and expresses `preserve`. The spec default `singleQuote: false` is represented by `quoteStyle: "preserve"`, not by forced double quotes, because preservation is the safer default for mini-notation.

### Note on `miniNotation.preserveContent`

The option exists for forward compatibility, but v1 validators reject `false` with `INVALID_CONFIG`. Changing pattern content requires a separately specified, semantics-proven transformation policy and dedicated tests.

## Profiles

Profiles are configuration presets, not separate engines. `standard`, `compact`, `expanded`, and `preserve` apply documented presets during config resolution, with explicit options taking precedence.

| Profile | Intent |
|---|---|
| `standard` | Default balanced behavior. |
| `compact` | Prefer single-line groups and fewer vertical breaks; still respect `printWidth` when possible. |
| `expanded` | Prefer multiline calls, objects, arrays, and chains. |
| `preserve` | Minimal normalization; keep user-authored line structure wherever safe. |

Resolution order:

1. Built-in defaults.
2. Selected profile preset.
3. Document/workspace configuration supplied by a host.
4. Per-request options.

## Validation

Validation runs before parsing. Invalid configuration throws `FormatterConfigError`.

Rules:

- numeric options must be finite integers in documented ranges;
- booleans must be actual booleans;
- enum values must be exact strings;
- nested objects must have the documented shape;
- unknown options are rejected by default;
- `miniNotation.preserveContent: false` is rejected in v1; omitting `miniNotation` or `preserveContent` means no override;
- `useTabs: true` with unsupported tab handling is rejected, not coerced;
- profile-specific overrides must still satisfy global validation.

The resolved configuration passed to rules is complete, immutable, and valid. Rules must not re-read raw user input.

## Preservation interaction

Configuration never overrides correctness invariants:

- quote conversion cannot alter string contents;
- trailing commas cannot be inserted where the pinned grammar rejects them;
- semicolons are added only where syntax permits;
- line width never justifies modifying protected content;
- error policy never repairs missing syntax.

### Ignore directives (v1)

The formatter recognizes three whole-line control comments:

- `// strudel-format-ignore` — leaves the following statement unchanged.
- `// strudel-format-ignore-start` — starts an ignored region.
- `// strudel-format-ignore-end` — ends an ignored region.

Malformed or unmatched directives are reported as diagnostics and preserve the affected source. Matching and formatting behavior is implemented in Phase 4.
