import assert from "node:assert/strict";
import test from "node:test";

import {
  align,
  concat,
  emptyLine,
  group,
  hardline,
  ifBreak,
  indent,
  lineSuffix,
  lineSuffixBoundary,
  softline,
  text,
  verbatim,
} from "../../../src/layout/builders";
import { printDoc, type PrintOptions } from "../../../src/layout/printer";
import { lastLineWidth, measureTextWidth } from "../../../src/layout/width";

const options: PrintOptions = {
  printWidth: 80,
  tabWidth: 2,
  useTabs: false,
  endOfLine: "\n",
};

test("group fits on one line and keeps softline flat", () => {
  const doc = group(concat(text("abc"), softline, text("def")));

  assert.equal(printDoc(doc, { ...options, printWidth: 20 }), "abcdef");
  assert.equal(printDoc(doc, { ...options, printWidth: 4 }), "abc\ndef");
});

test("ifBreak follows its referenced group", () => {
  const doc = concat(
    group(
      concat(
        text("f("),
        indent(concat(softline, text("arg"))),
        softline,
        text(")"),
      ),
      { id: "call" },
    ),
    ifBreak(text(";"), text(""), "call"),
  );

  assert.equal(printDoc(doc, { ...options, printWidth: 20 }), "f(arg)");
  assert.equal(
    printDoc(doc, { ...options, printWidth: 4 }),
    "f(\n  arg\n);",
  );
});

test("hard and empty lines emit the configured line ending", () => {
  const doc = concat(text("a"), hardline, text("b"), emptyLine, text("c"));

  assert.equal(printDoc(doc, options), "a\nb\n\nc");
  assert.equal(
    printDoc(doc, { ...options, endOfLine: "\r\n" }),
    "a\r\nb\r\n\r\nc",
  );
});

test("align offsets wrapped lines without changing top-level indentation", () => {
  const doc = group(
    concat(
      text("a:"),
      align(2, concat(softline, text("b"), softline, text("c"))),
    ),
    { breakParent: true },
  );

  assert.equal(printDoc(doc, options), "a:\n  b\n  c");
});

test("line suffixes flush before a line break or boundary", () => {
  const withBreak = concat(
    text("a"),
    lineSuffix(text(" // c")),
    hardline,
    text("b"),
  );
  const withBoundary = concat(
    text("a"),
    lineSuffix(text(" // c")),
    lineSuffixBoundary,
    text("b"),
  );

  assert.equal(printDoc(withBreak, options), "a // c\nb");
  assert.equal(printDoc(withBoundary, options), "a // cb");
});

test("indent can render tabs and verbatim text is emitted unchanged", () => {
  const doc = concat(
    text("a"),
    indent(concat(hardline, text("b"))),
    hardline,
    verbatim("c\td"),
  );

  assert.equal(printDoc(doc, { ...options, useTabs: true }), "a\n\tb\nc\td");
});

test("width helpers account for tabs and reset after newlines", () => {
  assert.equal(measureTextWidth("a\tb", 4, 1), 5);
  assert.equal(lastLineWidth("aaaa\nb", 2), 1);
  assert.equal(lastLineWidth("aaaa\r\nbc", 2), 2);
});
