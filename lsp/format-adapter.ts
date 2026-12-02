import type { FormatResult, SourceRange } from "../src/api/types";

export interface LspPosition {
  readonly line: number;
  readonly character: number;
}

export interface LspRange {
  readonly start: LspPosition;
  readonly end: LspPosition;
}

export interface LspTextEdit {
  readonly range: LspRange;
  readonly newText: string;
}

export function offsetToPosition(source: string, offset: number): LspPosition {
  let line = 0;
  let lineStart = 0;
  for (let index = 0; index < offset && index < source.length; index += 1) {
    if (source[index] === "\n") {
      line += 1;
      lineStart = index + 1;
    }
  }
  return { line, character: offset - lineStart };
}

export function positionToOffset(source: string, position: LspPosition): number {
  let line = 0;
  let index = 0;
  while (line < position.line && index < source.length) {
    if (source[index] === "\n") line += 1;
    index += 1;
  }
  if (line < position.line) return source.length;
  const character = Math.max(0, Math.floor(position.character));
  return Math.min(source.length, index + character);
}

export function rangeToSourceRange(source: string, range: LspRange): SourceRange {
  const startUtf16 = positionToOffset(source, range.start);
  const endUtf16 = positionToOffset(source, range.end);
  return { startUtf16, endUtf16: Math.max(startUtf16, endUtf16) };
}

export function fullDocumentEdit(
  source: string,
  result: FormatResult,
): LspTextEdit {
  return {
    range: {
      start: { line: 0, character: 0 },
      end: offsetToPosition(source, source.length),
    },
    newText: result.formatted,
  };
}

