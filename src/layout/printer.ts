import type { Doc } from "./doc";
import { measureTextWidth } from "./width";

export interface PrintOptions {
  readonly printWidth: number;
  readonly tabWidth: number;
  readonly useTabs: boolean;
  readonly endOfLine: "\n" | "\r\n";
  // Range formatting starts partway through a line: its column affects group
  // fitting, and continuation lines keep the containing line's indentation.
  readonly initialColumn?: number;
  readonly initialIndent?: string;
}

type Mode = "flat" | "break";

class Printer {
  private readonly parts: string[] = [];
  private readonly brokenGroups = new Set<string>();
  private readonly flatWidths = new WeakMap<Doc, number>();
  private pendingSuffixes: Doc[] = [];
  private column = 0;
  private indentLevel = 0;
  private alignStack: number[] = [];
  private atLineStart = true;

  private readonly initialColumn: number;
  private readonly initialIndent: string;

  constructor(private readonly options: PrintOptions) {
    this.initialColumn = options.initialColumn ?? 0;
    this.initialIndent = options.initialIndent ?? "";
    this.column = this.initialColumn;
    this.atLineStart = this.initialColumn === 0;
  }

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
        const fits =
          doc.breakParent !== true &&
          this.fits(doc.contents, this.options.printWidth - this.column);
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

  private fits(doc: Doc, remaining: number): boolean {
    if (remaining < 0) return false;
    const width = this.flatWidth(doc);
    return width !== Number.POSITIVE_INFINITY && width <= remaining;
  }

  private flatWidth(doc: Doc): number {
    const cached = this.flatWidths.get(doc);
    if (cached !== undefined) return cached;
    const width = this.computeFlatWidth(doc);
    this.flatWidths.set(doc, width);
    return width;
  }

  private computeFlatWidth(doc: Doc): number {
    switch (doc.type) {
      case "text":
      case "verbatim":
        return /[\r\n]/.test(doc.text)
          ? Number.POSITIVE_INFINITY
          : measureTextWidth(doc.text, this.options.tabWidth, 0);

      case "line":
        return doc.kind === "soft" ? 0 : Number.POSITIVE_INFINITY;

      case "concat": {
        let total = 0;
        for (const part of doc.parts) {
          const width = this.flatWidth(part);
          if (width === Number.POSITIVE_INFINITY) return Number.POSITIVE_INFINITY;
          total += width;
        }
        return total;
      }

      case "group":
        return doc.breakParent === true
          ? Number.POSITIVE_INFINITY
          : this.flatWidth(doc.contents);

      case "indent":
      case "align":
        return this.flatWidth(doc.contents);

      case "ifBreak":
        return this.flatWidth(doc.flat);

      case "lineSuffix":
      case "lineSuffixBoundary":
        return 0;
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
    const indent = this.initialIndent + baseIndent + alignment;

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

export function printDoc(doc: Doc, options: PrintOptions): string {
  return new Printer(options).print(doc);
}
