import type { CstNode, CstView, SourceSpan } from "../parser/cst-types";

export type ProtectedReason =
  | "string-content"
  | "template-content"
  | "comment"
  | "parentheses"
  | "syntax-error"
  | "missing-syntax"
  | "unsupported-syntax"
  | "ignore-directive";

export interface ProtectedRegion {
  readonly span: SourceSpan;
  readonly reason: ProtectedReason;
  readonly originalText: string;
}

export function collectProtectedRegions(cst: CstView): ProtectedRegion[] {
  const regions: ProtectedRegion[] = [];

  for (const node of cst.nodes()) {
    const reason = protectedReasonFor(node);
    if (!reason) continue;
    regions.push({
      span: node.span,
      reason,
      originalText: node.text,
    });
  }

  return regions;
}

function protectedReasonFor(node: CstNode): ProtectedReason | undefined {
  if (node.kind === "string") return "string-content";
  if (node.kind === "template_string") return "template-content";
  if (node.kind === "comment") return "comment";
  return undefined;
}

export function protectedRangeMap(
  regions: readonly ProtectedRegion[],
): ReadonlyMap<number, ProtectedRegion> {
  const map = new Map<number, ProtectedRegion>();
  for (const region of regions) {
    map.set(region.span.startUtf16, region);
  }
  return map;
}

export function isProtectedOffset(
  offset: number,
  regions: ReadonlyMap<number, ProtectedRegion>,
): boolean {
  for (const region of regions.values()) {
    if (offset >= region.span.startUtf16 && offset < region.span.endUtf16) {
      return true;
    }
  }
  return false;
}
