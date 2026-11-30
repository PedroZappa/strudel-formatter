import type { LineEnding } from "./line-endings";

export interface SourceDocument {
  readonly text: string;
  readonly utf16Length: number;

  // Metadata only; never used as a formatter offset.
  readonly utf8ByteLength: number;

  slice(startUtf16: number, endUtf16: number): string;

  lineStartUtf16(row: number): number;
  lineEndUtf16(row: number): number;
  lineEndingForRow(row: number): LineEnding;
  dominantLineEnding(): LineEnding;
}
