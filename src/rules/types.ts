import type { FormatDiagnostic } from "../api/types";
import type { ResolvedFormatConfig } from "../config/schema";
import type { Doc } from "../layout/doc";
import type { CstNode, CstView } from "../parser/cst-types";
import type { SourceDocument } from "../source/types";
import type { ProtectedRegion } from "../syntax/protected-ranges";

export interface SemanticMetadata {
  readonly compositionFunctions?: ReadonlySet<string>;
  readonly knownIdentifiers?: ReadonlySet<string>;
}

export interface DiagnosticSink {
  add(diagnostic: FormatDiagnostic): void;
}

export interface CommentAttachment {
  readonly comment: CstNode;
  readonly owner?: CstNode;
  readonly placement: "leading" | "trailing" | "detached";
}

export type CommentAttachmentTable = ReadonlyMap<
  number,
  readonly CommentAttachment[]
>;

export interface RuleContext {
  readonly config: ResolvedFormatConfig;
  readonly source: SourceDocument;
  readonly cst: CstView;
  readonly protectedRanges: ReadonlyMap<number, ProtectedRegion>;
  readonly comments: CommentAttachmentTable;
  readonly metadata: SemanticMetadata;
  readonly diagnostics: DiagnosticSink;
}

export type FormatRule = (node: CstNode, context: RuleContext) => Doc;

export interface RuleDispatch {
  ruleFor(node: CstNode): FormatRule | undefined;
}
