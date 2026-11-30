import type { SourceDocument } from "./types";
import { detectDominantLineEnding, type LineEnding } from "./line-endings";

interface LineInfo {
  readonly start: number;
  readonly contentEnd: number;
  readonly end: number;
  readonly ending?: LineEnding;
}

export class TextSourceDocument implements SourceDocument {
  readonly text: string;
  readonly utf16Length: number;
  readonly utf8ByteLength: number;

  private readonly lines: readonly LineInfo[];
  private readonly dominant: LineEnding;

  constructor(text: string) {
    this.text = text;
    this.utf16Length = text.length;
    this.utf8ByteLength = Buffer.byteLength(text, "utf8");
    this.lines = buildLineTable(text);
    this.dominant = detectDominantLineEnding(text);
  }

  slice(startUtf16: number, endUtf16: number): string {
    assertOffset("startUtf16", startUtf16, this.utf16Length);
    assertOffset("endUtf16", endUtf16, this.utf16Length);
    if (startUtf16 > endUtf16) {
      throw new RangeError("startUtf16 must not be greater than endUtf16");
    }
    return this.text.slice(startUtf16, endUtf16);
  }

  lineStartUtf16(row: number): number {
    return this.line(row).start;
  }

  lineEndUtf16(row: number): number {
    return this.line(row).contentEnd;
  }

  lineEndingForRow(row: number): LineEnding {
    return this.line(row).ending ?? this.dominant;
  }

  dominantLineEnding(): LineEnding {
    return this.dominant;
  }

  private line(row: number): LineInfo {
    if (!Number.isInteger(row) || row < 0 || row >= this.lines.length) {
      throw new RangeError(`row ${row} is out of range`);
    }
    return this.lines[row]!;
  }
}

function assertOffset(name: string, value: number, length: number): void {
  if (!Number.isInteger(value) || value < 0 || value > length) {
    throw new RangeError(`${name} must be an offset between 0 and ${length}`);
  }
}

function buildLineTable(text: string): readonly LineInfo[] {
  const lines: LineInfo[] = [];
  let start = 0;

  if (text.length === 0) {
    return [{ start: 0, contentEnd: 0, end: 0 }];
  }

  for (;;) {
    let index = start;
    while (index < text.length && text[index] !== "\n") index += 1;

    if (index < text.length) {
      const isCrLf = text[index - 1] === "\r";
      const contentEnd = isCrLf ? index - 1 : index;
      const end = index + 1;
      lines.push({
        start,
        contentEnd,
        end,
        ending: isCrLf ? "\r\n" : "\n",
      });
      start = end;
      if (start >= text.length) {
        lines.push({ start, contentEnd: text.length, end: text.length });
        break;
      }
      continue;
    }

    lines.push({ start, contentEnd: text.length, end: text.length });
    break;
  }

  return lines;
}

export function createSourceDocument(text: string): SourceDocument {
  return new TextSourceDocument(text);
}
