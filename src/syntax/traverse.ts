import type { CstNode } from "../parser/cst-types";

export function* walkCst(node: CstNode): Iterable<CstNode> {
  yield node;
  for (const child of node.children()) {
    yield* walkCst(child);
  }
}

export function collectNodes(
  root: CstNode,
  predicate: (node: CstNode) => boolean,
): CstNode[] {
  const matches: CstNode[] = [];
  for (const node of walkCst(root)) {
    if (predicate(node)) matches.push(node);
  }
  return matches;
}
