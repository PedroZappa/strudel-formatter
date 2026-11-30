import Parser = require("tree-sitter");
import type { SourceDocument } from "../source/types";
import type { CstNode, CstView, SourceSpan } from "./cst-types";

class AdapterCstNode implements CstNode {
  readonly kind: string;
  readonly named: boolean;
  readonly span: SourceSpan;
  readonly text: string;
  readonly isError: boolean;
  readonly isMissing: boolean;
  readonly hasError: boolean;

  constructor(
    private readonly raw: Parser.SyntaxNode,
    private readonly view: TreeCstView,
  ) {
    this.kind = raw.type;
    this.named = raw.isNamed;
    this.text = raw.text;
    this.isError = raw.isError;
    this.isMissing = raw.isMissing;
    this.hasError = raw.hasError;
    this.span = {
      startUtf16: raw.startIndex,
      endUtf16: raw.endIndex,
      startPosition: {
        row: raw.startPosition.row,
        utf16Column: raw.startPosition.column,
      },
      endPosition: {
        row: raw.endPosition.row,
        utf16Column: raw.endPosition.column,
      },
    };
  }

  field(name: string): CstNode | undefined {
    const child = this.raw.childForFieldName(name);
    return child ? this.view.wrap(child) : undefined;
  }

  fieldAll(name: string): readonly CstNode[] {
    return this.raw.childrenForFieldName(name).map((child) => this.view.wrap(child));
  }

  children(): readonly CstNode[] {
    return this.raw.children.map((child) => this.view.wrap(child));
  }

  namedChildren(): readonly CstNode[] {
    return this.raw.namedChildren.map((child) => this.view.wrap(child));
  }

  childByFieldOrFallback(field: string, index = 0): CstNode | undefined {
    const fieldChild = this.field(field);
    if (fieldChild) return fieldChild;
    return this.namedChildren()[index] ?? this.children()[index];
  }
}

class TreeCstView implements CstView {
  readonly source: SourceDocument;
  readonly root: CstNode;

  private readonly wrapped = new WeakMap<Parser.SyntaxNode, CstNode>();
  private readonly rawRoot: Parser.SyntaxNode;

  constructor(tree: Parser.Tree, source: SourceDocument) {
    this.source = source;
    this.rawRoot = tree.rootNode;
    this.root = this.wrap(this.rawRoot);
  }

  wrap(node: Parser.SyntaxNode): CstNode {
    const existing = this.wrapped.get(node);
    if (existing) return existing;
    const wrapped = new AdapterCstNode(node, this);
    this.wrapped.set(node, wrapped);
    return wrapped;
  }

  descendantForRange(startUtf16: number, endUtf16: number): CstNode | undefined {
    const find = (node: CstNode): CstNode | undefined => {
      const contains =
        node.span.startUtf16 <= startUtf16 && node.span.endUtf16 >= endUtf16;
      if (!contains) return undefined;
      for (const child of node.children()) {
        const found = find(child);
        if (found) return found;
      }
      return node;
    };
    return find(this.root);
  }

  *nodes(): Iterable<CstNode> {
    function* walk(node: CstNode): Iterable<CstNode> {
      yield node;
      for (const child of node.children()) {
        yield* walk(child);
      }
    }
    yield* walk(this.root);
  }
}

export function createCstView(tree: Parser.Tree, source: SourceDocument): CstView {
  return new TreeCstView(tree, source);
}
