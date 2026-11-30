export type LineEnding = "\n" | "\r\n";

export function endingAt(text: string, index: number): LineEnding | undefined {
  if (text[index] === "\r" && text[index + 1] === "\n") return "\r\n";
  if (text[index] === "\n") return "\n";
  return undefined;
}

export function detectDominantLineEnding(text: string): LineEnding {
  let lfCount = 0;
  let crlfCount = 0;

  for (let index = 0; index < text.length; index += 1) {
    const ending = endingAt(text, index);
    if (ending === "\r\n") {
      crlfCount += 1;
      index += 1;
    } else if (ending === "\n") {
      lfCount += 1;
    }
  }

  return crlfCount > lfCount ? "\r\n" : "\n";
}

export function renderLineEnding(configured: "lf" | "crlf" | "auto", dominant: LineEnding): LineEnding {
  if (configured === "lf") return "\n";
  if (configured === "crlf") return "\r\n";
  return dominant;
}
