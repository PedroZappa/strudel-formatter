import type { SourceRange } from "../api/types";
import { FormatterInternalError } from "../api/errors";

export function isValidSourceRange(range: SourceRange, documentLength: number): boolean {
  return (
    Number.isInteger(range.startUtf16) &&
    Number.isInteger(range.endUtf16) &&
    range.startUtf16 >= 0 &&
    range.endUtf16 >= range.startUtf16 &&
    range.endUtf16 <= documentLength
  );
}

export function assertValidSourceRange(range: SourceRange, documentLength: number): void {
  if (!isValidSourceRange(range, documentLength)) {
    throw new FormatterInternalError(
      `Invalid source range [${range.startUtf16}, ${range.endUtf16}] for document length ${documentLength}`,
    );
  }
}
