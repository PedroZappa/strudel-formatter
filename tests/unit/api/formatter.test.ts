import assert from "node:assert/strict";
import test from "node:test";

import {
  createFormatter,
  FormatterConfigError,
  FormatterInternalError,
} from "../../../src/index";
import { PARSER_VERSION } from "../../../src/parser/strudel-parser";
import formatterPackage from "../../../package.json";

const COMPLETE_SOURCE = '$: note("c3 e3 g3").gain(0.7)\n';
const INCOMPLETE_SOURCE = '$: note("c3"\n';
const INVALID_SOURCE = "$:\nconst = ;\n";

test("valid source round-trips exactly through the no-op formatter", () => {
  const formatter = createFormatter();

  for (const source of [
    COMPLETE_SOURCE,
    '$: note("c3 e3 g3").gain(0.7)\r\n',
    "// emoji: 🎵\n$: note('c3 e3')\n",
    "",
  ]) {
    const result = formatter.format(source);

    assert.equal(result.formatted, source);
    assert.equal(result.changed, false);
    assert.deepEqual(result.diagnostics, []);
    assert.equal(result.metadata.parserErrors, 0);
    assert.equal(result.metadata.partial, false);
    assert.equal(result.metadata.parserVersion, PARSER_VERSION);
    assert.equal(result.metadata.formatterVersion, formatterPackage.version);
  }
});

test("formatting is deterministic and idempotent", () => {
  const formatter = createFormatter();
  const first = formatter.format(COMPLETE_SOURCE);
  const second = formatter.format(COMPLETE_SOURCE);
  const third = formatter.format(first.formatted);

  assert.deepEqual(first, second);
  assert.equal(third.formatted, first.formatted);
  assert.equal(third.changed, false);
});

test("incomplete source is preserved and reported as partial", () => {
  const result = createFormatter().format(INCOMPLETE_SOURCE);
  const codes = result.diagnostics.map((diagnostic) => diagnostic.code);

  assert.equal(result.formatted, INCOMPLETE_SOURCE);
  assert.equal(result.changed, false);
  assert.equal(result.metadata.partial, true);
  assert.ok(result.metadata.parserErrors > 0);
  assert.ok(codes.includes("MISSING_SYNTAX"));
  assert.ok(codes.includes("UNSAFE_REGION_PRESERVED"));
});

test("strict policy refuses unsafe syntax without throwing", () => {
  const result = createFormatter({ errorPolicy: "strict" }).format(INVALID_SOURCE);
  const codes = result.diagnostics.map((diagnostic) => diagnostic.code);

  assert.equal(result.formatted, INVALID_SOURCE);
  assert.equal(result.changed, false);
  assert.equal(result.metadata.partial, true);
  assert.ok(codes.includes("SYNTAX_ERROR"));
  const preservation = result.diagnostics.find(
    (diagnostic) => diagnostic.code === "UNSAFE_REGION_PRESERVED",
  );
  assert.equal(preservation?.severity, "error");
});

test("check returns the same result shape as format", () => {
  const formatter = createFormatter({ printWidth: 80 });

  assert.deepEqual(formatter.check(COMPLETE_SOURCE), formatter.format(COMPLETE_SOURCE));
});

test("profiles are validated in Phase 1 but presets are deferred", () => {
  const formatter = createFormatter({ profile: "compact" });

  assert.equal(formatter.format(COMPLETE_SOURCE).formatted, COMPLETE_SOURCE);
  assert.throws(
    () => formatter.format(COMPLETE_SOURCE, { profile: "ultra" as never }),
    FormatterConfigError,
  );
});

test("formatRange is explicitly not implemented until Phase 4", () => {
  const formatter = createFormatter();

  assert.throws(
    () => formatter.formatRange(COMPLETE_SOURCE, { startUtf16: 0, endUtf16: 3 }),
    (error: unknown) =>
      error instanceof FormatterInternalError &&
      /Phase 4/.test(error.message),
  );
  assert.throws(
    () => formatter.formatRange(COMPLETE_SOURCE, { startUtf16: 4, endUtf16: 2 }),
    FormatterInternalError,
  );
});

test("invalid configuration throws before formatting", () => {
  const formatter = createFormatter();

  assert.throws(
    () => formatter.format(COMPLETE_SOURCE, { tabWidth: 0 }),
    FormatterConfigError,
  );
  assert.throws(() => createFormatter({ printWidth: 19 }), FormatterConfigError);
});
