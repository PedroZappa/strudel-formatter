import { concat, hardline, emptyLine, indent, text, verbatim } from "../layout/builders";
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

export const blockRule: FormatRule = (node, context) => {
  const statements = node.children().filter((child) => child.named);
  if (statements.length === 0) return text("{}");

  const trailing = trailingCommentStarts(context.comments);

  const parts: (ReturnType<typeof formatNode> | typeof hardline | typeof emptyLine)[] = [];
  let previousEnd = statements[0]!.span.startUtf16;
  let hasPreviousStatement = false;
  let lastStatementPartIndex = -1;
  let lastStatementNode: CstNode | undefined;
  let lastStatementVerbatim = false;

  for (let index = 0; index < statements.length; index += 1) {
    const statement = statements[index]!;

    if (
      statement.kind !== "comment" &&
      needsProtectiveSemicolon(statement, context, hasPreviousStatement) &&
      lastStatementPartIndex >= 0 &&
      lastStatementNode !== undefined &&
      !isBareUnparsedKeyword(lastStatementNode) &&
      !lastStatementVerbatim &&
      !preservesSemicolonVerbatim(lastStatementNode)
    ) {
      parts.splice(lastStatementPartIndex + 1, 0, text(";"));
    }

    const gap = context.source.slice(previousEnd, statement.span.startUtf16);
    const followsBareKeyword =
      lastStatementNode !== undefined &&
      isBareUnparsedKeyword(lastStatementNode) &&
      !/[\r\n]/.test(gap);
    if (index > 0) {
      parts.push(
        trailing.has(statement.span.startUtf16)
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
      afterBareKeyword
        ? verbatim(statement.text)
        : formatStatement(statement, context),
    );
    if (statement.kind !== "comment") {
      lastStatementPartIndex = parts.length - 1;
      lastStatementNode = statement;
      lastStatementVerbatim = afterBareKeyword;
      hasPreviousStatement = true;
    }
    previousEnd = statement.span.endUtf16;
  }

  return concat(
    text("{"),
    hardline,
    indent(concat(...parts)),
    hardline,
    text("}"),
  );
};
