import type { SourceDocument } from "../source/types";

export interface SyntaxPosition {
  readonly row: number;
  readonly utf16Column: number;
}

export interface SourceSpan {
  readonly startUtf16: number;
  readonly endUtf16: number;
  readonly startPosition: SyntaxPosition;
  readonly endPosition: SyntaxPosition;
}

export interface CstNode {
  readonly kind: string;
  readonly named: boolean;
  readonly span: SourceSpan;
  readonly text: string;
  readonly isError: boolean;
  readonly isMissing: boolean;
  readonly hasError: boolean;

  field(name: string): CstNode | undefined;
  fieldAll(name: string): readonly CstNode[];
  children(): readonly CstNode[];
  namedChildren(): readonly CstNode[];
  childByFieldOrFallback(field: string, index?: number): CstNode | undefined;
}

export interface CstView {
  readonly root: CstNode;
  readonly source: SourceDocument;
  descendantForRange(startUtf16: number, endUtf16: number): CstNode | undefined;
  nodes(): Iterable<CstNode>;
}
