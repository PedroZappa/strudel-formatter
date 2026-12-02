import { concat, hardline, emptyLine, text, verbatim } from "../layout/builders";
import { trailingCommentStarts } from "../syntax/comments";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import {
  formatStatement,
  isBareUnparsedKeyword,
  needsProtectiveSemicolon,
  preservesSemicolonVerbatim,
} from "./statements";
import type { FormatRule, RuleContext } from "./types";

const IGNORE_DIRECTIVES: ReadonlySet<string> = new Set([
  "// strudel-format-ignore",
  "// strudel-format-ignore-start",
  "// strudel-format-ignore-end",
]);

function isDirective(text: string): string | undefined {
  const trimmed = text.trim();
  return IGNORE_DIRECTIVES.has(trimmed) ? trimmed : undefined;
}

function isMalformedDirective(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.startsWith("// strudel-format-ignore") &&
    !IGNORE_DIRECTIVES.has(trimmed)
  );
}

export const sourceFileRule: FormatRule = (node, context) => {
  const children = node.children().filter((child) => child.named);
  if (children.length === 0) return text("");

  const trailing = trailingCommentStarts(context.comments);

  const parts: (ReturnType<typeof formatNode> | typeof hardline | typeof emptyLine)[] = [];
  let previousEnd = children[0]!.span.startUtf16;

  let ignoreNext = false;
  let regionActive = false;
  let hasPreviousStatement = false;
  let lastStatementPartIndex = -1;
  let lastStatementNode: CstNode | undefined;
  let lastStatementVerbatim = false;

  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!;

    if (child.kind === "comment") {
      const directive = isDirective(child.text);
      const malformed = isMalformedDirective(child.text);

      if (malformed) {
        context.diagnostics.add({
          code: "INVALID_IGNORE_DIRECTIVE",
          severity: "warning",
          message: "Malformed ignore directive was preserved",
          startUtf16: child.span.startUtf16,
          endUtf16: child.span.endUtf16,
        });
      }

      if (directive === "// strudel-format-ignore") {
        ignoreNext = true;
      } else if (directive === "// strudel-format-ignore-start") {
        if (regionActive) {
          context.diagnostics.add({
            code: "INVALID_IGNORE_DIRECTIVE",
            severity: "warning",
            message: "Unmatched ignore-start directive",
            startUtf16: child.span.startUtf16,
            endUtf16: child.span.endUtf16,
          });
        }
        regionActive = true;
      } else if (directive === "// strudel-format-ignore-end") {
        if (!regionActive) {
          context.diagnostics.add({
            code: "INVALID_IGNORE_DIRECTIVE",
            severity: "warning",
            message: "Unmatched ignore-end directive",
            startUtf16: child.span.startUtf16,
            endUtf16: child.span.endUtf16,
          });
        }
        regionActive = false;
      }

      const gap = context.source.slice(previousEnd, child.span.startUtf16);
      const followsBareKeyword =
        lastStatementNode !== undefined &&
        isBareUnparsedKeyword(lastStatementNode) &&
        !/[\r\n]/.test(gap);
      if (index > 0) {
        parts.push(
          trailing.has(child.span.startUtf16)
            ? text(" ")
            : gap.includes("\n\n")
              ? emptyLine
              : followsBareKeyword
                ? text(" ")
                : hardline,
        );
      }
      parts.push(verbatim(child.text));
      previousEnd = child.span.endUtf16;
      continue;
    }

    const ignored = ignoreNext || regionActive;
    ignoreNext = false;

    if (
      needsProtectiveSemicolon(child, context, hasPreviousStatement) &&
      lastStatementPartIndex >= 0 &&
      !lastStatementVerbatim &&
      lastStatementNode !== undefined &&
      !isBareUnparsedKeyword(lastStatementNode) &&
      !preservesSemicolonVerbatim(lastStatementNode)
    ) {
      // Keep the separator on the preceding statement's line: the parser folds
      // a leading `;` into that statement, so a prefix would not reparse stably.
      parts.splice(lastStatementPartIndex + 1, 0, text(";"));
    }

    const gap = context.source.slice(previousEnd, child.span.startUtf16);
    const followsBareKeyword =
      lastStatementNode !== undefined &&
      isBareUnparsedKeyword(lastStatementNode) &&
      !/[\r\n]/.test(gap);
    if (index > 0) {
      parts.push(
        trailing.has(child.span.startUtf16)
          ? text(" ")
          : gap.includes("\n\n")
            ? emptyLine
            : followsBareKeyword
              ? text(" ")
              : hardline,
      );
    }

    const afterBareKeyword =
      lastStatementNode !== undefined && isBareUnparsedKeyword(lastStatementNode);
    parts.push(
      ignored || afterBareKeyword
        ? verbatim(child.text)
        : formatStatement(child, context),
    );
    lastStatementPartIndex = parts.length - 1;
    lastStatementNode = child;
    lastStatementVerbatim = ignored || afterBareKeyword;
    hasPreviousStatement = true;
    previousEnd = child.span.endUtf16;
  }

  if (regionActive) {
    const last = children[children.length - 1]!;
    context.diagnostics.add({
      code: "INVALID_IGNORE_DIRECTIVE",
      severity: "warning",
      message: "Unmatched ignore-start directive",
      startUtf16: last.span.startUtf16,
      endUtf16: last.span.endUtf16,
    });
  }

  if (context.source.text.endsWith("\n") || context.source.text.endsWith("\r")) {
    parts.push(hardline);
  }

  return concat(...parts);
};