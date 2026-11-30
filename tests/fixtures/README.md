# Fixture corpus

Exact input/output snapshots for the formatter, organised by the categories in
[`docs/TESTING.md`](../../docs/TESTING.md).

```text
tests/fixtures/<category>/<case>/
  input.strdl          # formatter input
  expected.strdl       # exact expected output
  config.json          # optional PartialFormatConfig overrides
  diagnostics.json     # optional expected diagnostic codes and partial flag
```

`diagnostics.json` uses this shape:

```json
{
  "codes": ["MISSING_SYNTAX", "UNSAFE_REGION_PRESERVED"],
  "partial": true
}
```

When the file is absent, the fixture must format without diagnostics and with
`metadata.partial === false`.

`fixtures.test.ts` checks every case for:

1. exact output and `changed` flag;
2. expected diagnostic codes and `metadata.partial`;
3. idempotency (`format(expected) === expected`);
4. preservation of string contents, template text, and comment text/order;
5. a normalized CST shape that ignores semicolons, commas, and layout.

Add a case by creating a directory with `input.strdl` and `expected.strdl`.
Generate `expected.strdl` from reviewed formatter output, not by hand-waving:
the snapshot is the contract for that case.
