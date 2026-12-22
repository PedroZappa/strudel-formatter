import Parser = require("tree-sitter");
import type { SourceDocument } from "../source/types";
import type { CstNode, CstView, SourceSpan } from "./cst-types";

// Since parser 2.1.0, mini-notation is parsed structurally only inside the
// `pattern` field of `string` and `template_string` nodes. Errors confined to
// these subtrees are literal content (ADR-003), not JavaScript syntax errors.
export function isMiniNotationNode(node: CstNode): boolean {
  return node.kind.startsWith("mini_");
}

class AdapterCstNode implements CstNode {
  readonly kind: string;
  readonly named: boolean;
  readonly isError: boolean;
  readonly isMissing: boolean;

  private effectiveHasError: boolean;

  private textCache: string | undefined;
  private spanCache: SourceSpan | undefined;

  // The parse tree is immutable while formatting. Rule dispatch, syntax
  // analysis, comment analysis, and protected-range collection all walk the
  // same nodes, so materialize each child list once instead of per traversal.
  private childrenCache: readonly CstNode[] | undefined;
  private namedChildrenCache: readonly CstNode[] | undefined;
  private readonly fieldCache = new Map<string, CstNode | undefined>();
  private readonly fieldAllCache = new Map<string, readonly CstNode[]>();

  constructor(
    private readonly raw: Parser.SyntaxNode,
    private readonly view: TreeCstView,
  ) {
    this.kind = raw.type;
    this.named = raw.isNamed;
    this.isError = raw.isError;
    this.isMissing = raw.isMissing;
    this.effectiveHasError = raw.hasError;
  }

  get hasError(): boolean {
    return this.effectiveHasError;
  }

  suppressProtectedError(): void {
    this.effectiveHasError = false;
  }

  recomputeErrorFromChildren(): void {
    this.effectiveHasError = this.children().some((child) => child.hasError);
  }

  // Analysis passes only need node flags; reading text and positions from the
  // native binding is expensive and is deferred until a rule actually needs it.
  get text(): string {
    if (this.textCache === undefined) this.textCache = this.raw.text;
    return this.textCache;
  }

  get span(): SourceSpan {
    if (this.spanCache === undefined) {
      const raw = this.raw;
      this.spanCache = {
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
    return this.spanCache;
  }

  field(name: string): CstNode | undefined {
    if (!this.fieldCache.has(name)) {
      const child = this.raw.childForFieldName(name);
      this.fieldCache.set(name, child ? this.view.wrap(child) : undefined);
    }
    return this.fieldCache.get(name);
  }

  fieldAll(name: string): readonly CstNode[] {
    let cached = this.fieldAllCache.get(name);
    if (cached === undefined) {
      cached = this.raw.childrenForFieldName(name).map((child) => this.view.wrap(child));
      this.fieldAllCache.set(name, cached);
    }
    return cached;
  }

  children(): readonly CstNode[] {
    if (this.childrenCache === undefined) {
      this.childrenCache = this.raw.children.map((child) => this.view.wrap(child));
    }
    return this.childrenCache;
  }

  namedChildren(): readonly CstNode[] {
    if (this.namedChildrenCache === undefined) {
      this.namedChildrenCache = this.children().filter((child) => child.named);
    }
    return this.namedChildrenCache;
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
  private nodeList: readonly CstNode[] | undefined;

  constructor(tree: Parser.Tree, source: SourceDocument) {
    this.source = source;
    this.rawRoot = tree.rootNode;
    this.root = this.wrap(this.rawRoot);
    if (this.rawRoot.hasError) this.suppressProtectedLiteralErrors();
  }

  private suppressProtectedLiteralErrors(): void {
    // Pre-order traversal reversed puts every descendant before its ancestors,
    // so one pass recomputes `hasError` from the leaves upward. Errors inside
    // `mini_*` subtrees are dropped; errors in real syntax (including template
    // substitutions and missing literal delimiters) still propagate.
    for (const node of [...this.nodes()].reverse()) {
      if (!(node instanceof AdapterCstNode)) continue;
      if (isMiniNotationNode(node)) {
        node.suppressProtectedError();
      } else if (!node.isError && !node.isMissing) {
        node.recomputeErrorFromChildren();
      }
    }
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
    if (this.nodeList === undefined) {
      const nodes: CstNode[] = [];
      const walk = (node: CstNode): void => {
        nodes.push(node);
        for (const child of node.children()) walk(child);
      };
      walk(this.root);
      this.nodeList = nodes;
    }
    yield* this.nodeList;
  }
}

export function createCstView(tree: Parser.Tree, source: SourceDocument): CstView {
  return new TreeCstView(tree, source);
}
