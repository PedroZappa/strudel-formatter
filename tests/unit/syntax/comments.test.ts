import assert from "node:assert/strict";
import test from "node:test";

import { createFormatter } from "../../../src/index";
import { createCstView } from "../../../src/parser/cst-view";
import { parseStrudel } from "../../../src/parser/strudel-parser";
import { createSourceDocument } from "../../../src/source/source-document";
import { analyzeComments } from "../../../src/syntax/comments";
import {
  collectProtectedRegions,
  protectedRangeMap,
  isProtectedOffset,
} from "../../../src/syntax/protected-ranges";

function viewFor(source: string) {
  const document = createSourceDocument(source);
  return { document, cst: createCstView(parseStrudel(source), document) };
}

test("comments attach as leading, trailing, and detached", () => {
  const source = "// leading\ns(\"bd\") // trailing\n\n// detached\n\ns(\"hh\")\n";
  const { document, cst } = viewFor(source);
  const table = analyzeComments(cst, document);

  const attachments = [...table.values()].flat();
  assert.equal(attachments.length, 3);
  assert.ok(attachments.some((entry) => entry.placement === "leading"));
  assert.ok(attachments.some((entry) => entry.placement === "trailing"));
  assert.ok(attachments.some((entry) => entry.placement === "detached"));
});

test("comments inside arguments attach to nearby argument nodes", () => {
  const source = "stack(\n  s(\"bd\"), // first\n  s(\"hh\")\n)\n";
  const { document, cst } = viewFor(source);
  const table = analyzeComments(cst, document);
  const attachments = [...table.values()].flat();

  assert.equal(attachments.length, 1);
  assert.equal(attachments[0]!.placement, "trailing");
  assert.equal(attachments[0]!.owner?.text, "s(\"bd\")");
});

test("protected regions cover strings, templates, and comments", () => {
  const source = "const a = \"mini bd sd\";\nconst b = `x${a}`;\n// comment\n";
  const { cst } = viewFor(source);
  const regions = collectProtectedRegions(cst);
  const reasons = regions.map((region) => region.reason);

  assert.ok(reasons.includes("string-content"));
  assert.ok(reasons.includes("template-content"));
  assert.ok(reasons.includes("comment"));

  const map = protectedRangeMap(regions);
  const stringRegion = regions.find((region) => region.reason === "string-content")!;
  assert.equal(isProtectedOffset(stringRegion.span.startUtf16, map), true);
});

test("formatter preserves mini-notation content even with quote conversion", () => {
  const formatter = createFormatter({ quoteStyle: "single" });

  assert.equal(
    formatter.format('s("[bd bd] [~ bd]")\n').formatted,
    "s('[bd bd] [~ bd]')\n",
  );
  assert.equal(
    formatter.format('s("can\'t")\n').formatted,
    's("can\'t")\n',
  );
});

test("commented containers are preserved without dropping comments", () => {
  const source = "stack(\n  s(\"bd\"), // first\n  s(\"hh\")\n)\n";
  const result = createFormatter().format(source);

  assert.equal(result.formatted, source);
  assert.equal(result.changed, false);
});

test("field-reconstructed constructs fall back to verbatim when comments are present", () => {
  const formatter = createFormatter();
  const sources = [
    "note(\"c3\")\n  // layer\n  .gain(0.7)\n",
    "note(\"c3\") // layer\n  .gain(0.7)\n",
    "const x = a /* plus */ + b\n",
    "const y = (/* inner */ a)\n",
    "import /* named */ { a } from \"m\"\n",
  ];

  for (const source of sources) {
    const result = formatter.format(source);
    assert.equal(result.formatted, source);
    assert.equal(result.changed, false);
  }
});
