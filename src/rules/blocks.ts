import { concat, hardline, emptyLine, indent, text } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import { formatNode } from "./dispatch";
import type { FormatRule, RuleContext } from "./types";

export const blockRule: FormatRule = (node, context) => {
  const statements = node.children().filter((child) => child.named);
  if (statements.length === 0) return text("{}");

  const parts: (ReturnType<typeof formatNode> | typeof hardline | typeof emptyLine)[] = [];
  let previousEnd = statements[0]!.span.startUtf16;

  for (let index = 0; index < statements.length; index += 1) {
    const statement = statements[index]!;
    const gap = context.source.slice(previousEnd, statement.span.startUtf16);
    if (index > 0) {
      parts.push(gap.includes("\n\n") ? emptyLine : hardline);
    }
    parts.push(formatNode(statement, context));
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
