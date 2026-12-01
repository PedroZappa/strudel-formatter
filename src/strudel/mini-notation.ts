/**
 * Mini-notation protection helpers.
 *
 * Mini-notation is opaque by default (ADR-003). These helpers make that policy
 * explicit and reusable without implementing a mini-notation parser.
 */

export const MINI_NOTATION_PRESERVE_CONTENT = true as const;

export function preserveMiniNotationContent(value: string): string {
  return value;
}

export function isMiniNotationProtected(): true {
  return true;
}
