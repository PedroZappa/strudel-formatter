import type { FormatResult } from "../src/api/types";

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

