import type { CstNode, CstView } from "../parser/cst-types";
import type { SourceDocument } from "../source/types";
import type { SourceRange } from "../api/types";
import type { ProtectedRegion } from "../syntax/protected-ranges";

export interface SafeRegion {
  readonly node: CstNode;
  readonly startUtf16: number;
  readonly endUtf16: number;
  readonly expanded: boolean;
}

const PROTECTED_NODE_KINDS: ReadonlySet<string> = new Set([
  "string",
  "template_string",
  "comment",
]);

/**
 * Select the smallest syntax node that safely encloses `range`.
 *
 * Returns `undefined` when no safe region exists, for example when the range
 * partially intersects protected content or an error/missing node.
 */
export function smallestSafeEnclosingRegion(
  cst: CstView,
  source: SourceDocument,
  range: SourceRange,
  protectedRanges: ReadonlyMap<number, ProtectedRegion> = new Map(),
): SafeRegion | undefined {
  if (
    !Number.isInteger(range.startUtf16) ||
    !Number.isInteger(range.endUtf16) ||
    range.startUtf16 < 0 ||
    range.endUtf16 < range.startUtf16 ||
    range.endUtf16 > source.utf16Length
  ) {
    return undefined;
  }

  const node = cst.descendantForRange(range.startUtf16, range.endUtf16);
  if (!node) return undefined;

  if (PROTECTED_NODE_KINDS.has(node.kind)) return undefined;
  if (node.isError || node.isMissing || node.hasError) return undefined;

  // A range covering the whole document is full-document formatting, not a
  // range operation; selecting the root here would hide that distinction.
  if (node === cst.root && !(range.startUtf16 === 0 && range.endUtf16 === source.utf16Length)) {
    return undefined;
  }

  for (const region of protectedRanges.values()) {
    const intersects =
      region.span.startUtf16 < range.endUtf16 &&
      region.span.endUtf16 > range.startUtf16;
    if (!intersects) continue;

    const fullyContained =
      region.span.startUtf16 >= range.startUtf16 &&
      region.span.endUtf16 <= range.endUtf16;
    if (!fullyContained) return undefined;
  }

  return {
    node,
    startUtf16: node.span.startUtf16,
    endUtf16: node.span.endUtf16,
    expanded:
      node.span.startUtf16 !== range.startUtf16 ||
      node.span.endUtf16 !== range.endUtf16,
  };
}
