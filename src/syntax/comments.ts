import type { CstNode, CstView } from "../parser/cst-types";
import type { SourceDocument } from "../source/types";
import type {
  CommentAttachment,
  CommentAttachmentTable,
} from "../rules/types";

export function analyzeComments(
  cst: CstView,
  source: SourceDocument,
): CommentAttachmentTable {
  const table = new Map<number, CommentAttachment[]>();

  // JavaScript/Strudel comments always start with one of these markers. A
  // comment-free document needs no tree walk at all.
  if (!source.text.includes("//") && !source.text.includes("/*")) return table;

  const visit = (node: CstNode): void => {
    const siblings = node.namedChildren();

    for (let index = 0; index < siblings.length; index += 1) {
      const child = siblings[index]!;
      if (child.kind === "comment") {
        attachComment(child, siblings, index, node, source, table);
      }
      visit(child);
    }
  };

  visit(cst.root);
  return table;
}

function attachComment(
  comment: CstNode,
  siblings: readonly CstNode[],
  index: number,
  parent: CstNode,
  source: SourceDocument,
  table: Map<number, CommentAttachment[]>,
): void {
  const previous = findSibling(siblings, index, -1);
  const next = findSibling(siblings, index, 1);

  const beforeGap = previous
    ? source.slice(previous.span.endUtf16, comment.span.startUtf16)
    : "";
  const afterGap = next
    ? source.slice(comment.span.endUtf16, next.span.startUtf16)
    : "";

  let owner: CstNode;
  let placement: CommentAttachment["placement"];

  if (previous && !/[\r\n]/.test(beforeGap)) {
    owner = previous;
    placement = "trailing";
  } else if (next && !/[\r\n]{2,}/.test(afterGap)) {
    owner = next;
    placement = "leading";
  } else if (previous) {
    owner = previous;
    placement = "detached";
  } else if (next) {
    owner = next;
    placement = "detached";
  } else {
    owner = parent;
    placement = "detached";
  }

  const attachments = table.get(owner.span.startUtf16) ?? [];
  attachments.push({ comment, owner, placement });
  table.set(owner.span.startUtf16, attachments);
}

function findSibling(
  siblings: readonly CstNode[],
  start: number,
  direction: -1 | 1,
): CstNode | undefined {
  for (
    let index = start + direction;
    index >= 0 && index < siblings.length;
    index += direction
  ) {
    const sibling = siblings[index]!;
    if (sibling.kind !== "comment") return sibling;
  }
  return undefined;
}

export function trailingCommentStarts(
  table: CommentAttachmentTable,
): ReadonlySet<number> {
  const starts = new Set<number>();
  for (const attachments of table.values()) {
    for (const attachment of attachments) {
      if (attachment.placement === "trailing") {
        starts.add(attachment.comment.span.startUtf16);
      }
    }
  }
  return starts;
}
