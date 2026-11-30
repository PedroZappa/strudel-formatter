import type { Doc } from "./doc";
import { measureTextWidth } from "./width";

export interface PrintOptions {
  readonly printWidth: number;
  readonly tabWidth: number;
  readonly useTabs: boolean;
  readonly endOfLine: "\n" | "\r\n";
}

type Mode = "flat" | "break";

class Printer {
  private readonly parts: string[] = [];
  private readonly brokenGroups = new Set<string>();
  private pendingSuffixes: Doc[] = [];
  private column = 0;
  private indentLevel = 0;
  private alignStack: number[] = [];
  private atLineStart = true;

  constructor(private readonly options: PrintOptions) {}

  print(doc: Doc): string {
    this.emit(doc, "break");
    this.flushSuffixes();
    return this.parts.join("");
  }

  private emit(doc: Doc, mode: Mode): void {
    switch (doc.type) {
      case "text":
      case "verbatim":
        this.appendRaw(doc.text);
        return;

      case "line":
        if (doc.kind === "soft") {
          if (mode === "break") this.writeLine(1);
          return;
        }
        this.writeLine(doc.kind === "empty" ? 2 : 1);
        return;

      case "concat":
        for (const part of doc.parts) this.emit(part, mode);
        return;

      case "group": {
        const width = flatWidth(doc.contents, this.options.tabWidth);
        const fits =
          doc.breakParent !== true &&
          width !== Number.POSITIVE_INFINITY &&
          width <= this.options.printWidth - this.column;
        if (doc.id !== undefined) {
          if (fits) this.brokenGroups.delete(doc.id);
          else this.brokenGroups.add(doc.id);
        }
        this.emit(doc.contents, fits ? "flat" : "break");
        return;
      }

      case "indent":
        this.indentLevel += 1;
        this.emit(doc.contents, mode);
        this.indentLevel -= 1;
        return;

      case "align":
        this.alignStack.push(doc.spaces);
        this.emit(doc.contents, mode);
        this.alignStack.pop();
        return;

      case "ifBreak": {
        const broken = doc.groupId
          ? this.brokenGroups.has(doc.groupId)
          : mode === "break";
        this.emit(broken ? doc.broken : doc.flat, mode);
        return;
      }

      case "lineSuffix":
        this.pendingSuffixes.push(doc.contents);
        return;

      case "lineSuffixBoundary":
        this.flushSuffixes();
        return;
    }
  }

  private appendRaw(value: string): void {
    if (value.length === 0) return;
    if (this.atLineStart) this.writeIndent();

    this.parts.push(value);
    this.column = lastSegmentWidth(value, this.options.tabWidth, this.column);
    this.atLineStart = false;
  }

  private writeIndent(): void {
    const baseIndent = this.options.useTabs
      ? "\t".repeat(this.indentLevel)
      : " ".repeat(this.indentLevel * this.options.tabWidth);
    const alignment = " ".repeat(
      this.alignStack.reduce((total, spaces) => total + spaces, 0),
    );
    const indent = baseIndent + alignment;

    if (indent.length === 0) {
      this.atLineStart = false;
      return;
    }

    this.parts.push(indent);
    this.column = measureTextWidth(indent, this.options.tabWidth, 0);
    this.atLineStart = false;
  }

  private writeLine(count: number): void {
    this.flushSuffixes();
    for (let index = 0; index < count; index += 1) {
      this.parts.push(this.options.endOfLine);
      this.column = 0;
      this.atLineStart = true;
    }
  }

  private flushSuffixes(): void {
    if (this.pendingSuffixes.length === 0) return;
    const suffixes = this.pendingSuffixes;
    this.pendingSuffixes = [];
    for (const suffix of suffixes) this.emit(suffix, "flat");
  }
}

function lastSegmentWidth(value: string, tabWidth: number, startColumn: number): number {
  const lastBreak = Math.max(value.lastIndexOf("\n"), value.lastIndexOf("\r"));
  if (lastBreak === -1) return measureTextWidth(value, tabWidth, startColumn);
  return measureTextWidth(value.slice(lastBreak + 1), tabWidth, 0);
}

function flatWidth(doc: Doc, tabWidth: number): number {
  switch (doc.type) {
    case "text":
    case "verbatim":
      return /[\r\n]/.test(doc.text)
        ? Number.POSITIVE_INFINITY
        : measureTextWidth(doc.text, tabWidth, 0);

    case "line":
      return doc.kind === "soft" ? 0 : Number.POSITIVE_INFINITY;

    case "concat":
      return doc.parts.reduce(
        (total, part) => total + flatWidth(part, tabWidth),
        0,
      );

    case "group":
      return doc.breakParent === true
        ? Number.POSITIVE_INFINITY
        : flatWidth(doc.contents, tabWidth);

    case "indent":
    case "align":
      return flatWidth(doc.contents, tabWidth);

    case "ifBreak":
      return flatWidth(doc.flat, tabWidth);

    case "lineSuffix":
    case "lineSuffixBoundary":
      return 0;
  }
}

export function printDoc(doc: Doc, options: PrintOptions): string {
  return new Printer(options).print(doc);
}
