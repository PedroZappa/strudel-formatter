export function measureTextWidth(text: string, tabWidth: number, startColumn = 0): number {
  let column = startColumn;

  for (const char of text) {
    if (char === "\n") {
      column = 0;
    } else if (char === "\r") {
      continue;
    } else if (char === "\t") {
      column += tabWidth - (column % tabWidth);
    } else {
      column += 1;
    }
  }

  return column;
}

export function lastLineWidth(text: string, tabWidth: number): number {
  const lastBreak = Math.max(text.lastIndexOf("\n"), text.lastIndexOf("\r"));
  const segment = lastBreak === -1 ? text : text.slice(lastBreak + 1);
  return measureTextWidth(segment, tabWidth);
}
