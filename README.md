# strudel-formatter

An independent, syntax-aware formatter for [Strudel](https://strudel.cc/) source code. It preserves mini-notation and comments, formats incomplete live-coded input conservatively, and exposes full-document and safe range formatting through a small TypeScript API.

## Install

```bash
npm install strudel-formatter@0.3.0
```

Requires Node.js 18 or later. The parser is pinned to `tree-sitter-strudel@3.0.1` with `tree-sitter@0.25.1`; both are installed as dependencies. License: AGPL-3.0-or-later.

## Usage

```ts
import { createFormatter } from "strudel-formatter";

const formatter = createFormatter({ printWidth: 100 });
const result = formatter.format('$: note("c3 e3 g3").gain(0.7)');

if (result.changed) console.log(result.formatted);
for (const diagnostic of result.diagnostics) {
  console.warn(diagnostic.code, diagnostic.message);
}
```

Range formatting uses UTF-16 offsets:

```ts
const result = formatter.formatRange(source, { startUtf16: 40, endUtf16: 120 });
```

LSP consumers can use the dependency-free conversion helpers exported at `strudel-formatter/lsp`:

```ts
import { fullDocumentEdit, rangeToSourceRange } from "strudel-formatter/lsp";
```

The LSP server is maintained separately in [`strudel-lsp-server`](https://github.com/PedroZappa/strudel-lsp-server); see [LSP_INTEGRATION.md](docs/LSP_INTEGRATION.md).

## Documentation

- [Public API](docs/API.md)
- [Configuration](docs/CONFIGURATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Testing](docs/TESTING.md)
- [Production readiness roadmap](docs/ROADMAP.md)
- [Release notes](CHANGELOG.md)
- [Full documentation index](docs/README.md)
