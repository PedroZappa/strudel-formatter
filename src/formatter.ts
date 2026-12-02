import {
  FormatterConfigError,
  FormatterInternalError,
  FormatterParserError,
} from "./api/errors";
import type {
  FormatCheckResult,
  FormatDiagnostic,
  FormatResult,
  Formatter,
  SourceRange,
} from "./api/types";
import { resolveConfig, resolveConfigLayers } from "./config/resolve";
import type {
  PartialFormatConfig,
  ResolvedFormatConfig,
} from "./config/schema";
import { printDoc } from "./layout/printer";
import { measureTextWidth } from "./layout/width";
import { createCstView } from "./parser/cst-view";
import { PARSER_VERSION, parseStrudel } from "./parser/strudel-parser";
import { createBootstrapDispatch, formatNode } from "./rules/dispatch";
import type { DiagnosticSink, RuleContext } from "./rules/types";
import { assertValidSourceRange } from "./source/ranges";
import { smallestSafeEnclosingRegion } from "./range/boundaries";
import { createSourceDocument } from "./source/source-document";
import { renderLineEnding } from "./source/line-endings";
import { analyzeSyntaxErrors, type SyntaxAnalysis } from "./syntax/error-regions";
import { analyzeComments } from "./syntax/comments";
import { DEFAULT_COMPOSITION_FUNCTIONS } from "./strudel/composition-metadata";
import {
  collectProtectedRegions,
  protectedRangeMap,
} from "./syntax/protected-ranges";

import formatterPackage from "../package.json";

const FORMATTER_VERSION: string = formatterPackage.version;
const RULE_DISPATCH = createBootstrapDispatch();

export function createFormatter(options?: PartialFormatConfig): Formatter {
  const instanceConfig = resolveConfig(options);
  const resolveForRequest = (requestOptions?: PartialFormatConfig) =>
    requestOptions
      ? resolveConfigLayers(options, requestOptions)
      : instanceConfig;

  const format = (
    source: string,
    requestOptions?: PartialFormatConfig,
  ): FormatResult =>
    guard(() => {
      return formatDocument(source, resolveForRequest(requestOptions));
    });

  const formatRange = (
    source: string,
    range: SourceRange,
    requestOptions?: PartialFormatConfig,
  ): FormatResult =>
    guard(() => {
      assertStringSource(source);
      const config = resolveForRequest(requestOptions);
      assertValidSourceRange(range, source.length);

      if (range.startUtf16 === 0 && range.endUtf16 === source.length) {
        return formatDocument(source, config);
      }

      const document = createSourceDocument(source);
      let tree;
      try {
        tree = parseStrudel(source);
      } catch (cause) {
        throw new FormatterParserError("Unable to parse Strudel source", { cause });
      }
      const cst = createCstView(tree, document);
      const analysis = analyzeSyntaxErrors(cst);
      const protectedRanges = protectedRangeMap([
        ...analysis.regions,
        ...collectProtectedRegions(cst),
      ]);
      const comments = analyzeComments(cst, document);

      const diagnostics = [...analysis.diagnostics];
      const strictRefusal = config.errorPolicy === "strict" && analysis.hasErrors;

      if (analysis.regions.length > 0) {
        diagnostics.push({
          code: "UNSAFE_REGION_PRESERVED",
          severity: strictRefusal ? "error" : "info",
          message: strictRefusal
            ? "Strict policy refused to format source with syntax errors"
            : "Syntax uncertainty was preserved verbatim",
          startUtf16: analysis.regions[0]!.span.startUtf16,
          endUtf16: analysis.regions[0]!.span.endUtf16,
        });
      }

      if (strictRefusal) {
        return makeResult(source, source, diagnostics, analysis);
      }

      const region = smallestSafeEnclosingRegion(cst, document, range, protectedRanges);
      if (!region) {
        diagnostics.push({
          code: "RANGE_NOT_SAFE",
          severity: "warning",
          message: "No safe enclosing syntax region was found for the requested range",
          startUtf16: range.startUtf16,
          endUtf16: range.endUtf16,
        });
        return makeResult(source, source, diagnostics, analysis);
      }

      const emittedDiagnostics: FormatDiagnostic[] = [];
      const sink: DiagnosticSink = {
        add(diagnostic) {
          emittedDiagnostics.push(diagnostic);
        },
      };
      const context: RuleContext = {
        config,
        source: document,
        cst,
        protectedRanges,
        comments,
        metadata: { compositionFunctions: DEFAULT_COMPOSITION_FUNCTIONS },
        diagnostics: sink,
      };

      const nodeStart = region.node.span.startUtf16;
      const lineStart = document.lineStartUtf16(region.node.span.startPosition.row);
      let indentEnd = lineStart;
      while (
        indentEnd < nodeStart &&
        (document.text[indentEnd] === " " || document.text[indentEnd] === "\t")
      ) {
        indentEnd += 1;
      }
      const initialIndent = document.text.slice(lineStart, indentEnd);
      const initialColumn = measureTextWidth(
        document.text.slice(lineStart, nodeStart),
        config.tabWidth,
      );
      const lineEnding = renderLineEnding(config.endOfLine, document.dominantLineEnding());
      const renderedRegion = printDoc(formatNode(region.node, context, RULE_DISPATCH), {
        printWidth: config.printWidth,
        tabWidth: config.tabWidth,
        useTabs: config.useTabs,
        endOfLine: lineEnding,
        initialColumn,
        initialIndent,
      });

      const formatted =
        source.slice(0, region.startUtf16) + renderedRegion + source.slice(region.endUtf16);

      return makeResult(source, formatted, [...diagnostics, ...emittedDiagnostics], analysis);
    });

  return {
    format,
    formatRange,
    check(source, requestOptions) {
      return format(source, requestOptions) as FormatCheckResult;
    },
  };
}

function formatDocument(source: string, config: ResolvedFormatConfig): FormatResult {
  assertStringSource(source);
  const document = createSourceDocument(source);

  let tree;
  try {
    tree = parseStrudel(source);
  } catch (cause) {
    throw new FormatterParserError("Unable to parse Strudel source", { cause });
  }

  const cst = createCstView(tree, document);
  const analysis = analyzeSyntaxErrors(cst);

  const diagnostics = [...analysis.diagnostics];
  const strictRefusal = config.errorPolicy === "strict" && analysis.hasErrors;

  if (analysis.regions.length > 0) {
    const firstSpan = analysis.regions[0]!.span;
    diagnostics.push({
      code: "UNSAFE_REGION_PRESERVED",
      severity: strictRefusal ? "error" : "info",
      message: strictRefusal
        ? "Strict policy refused to format source with syntax errors"
        : "Syntax uncertainty was preserved verbatim",
      startUtf16: firstSpan.startUtf16,
      endUtf16: firstSpan.endUtf16,
    });
  }

  if (strictRefusal) {
    return makeResult(source, source, diagnostics, analysis);
  }

  const emittedDiagnostics: FormatDiagnostic[] = [];
  const sink: DiagnosticSink = {
    add(diagnostic) {
      emittedDiagnostics.push(diagnostic);
    },
  };

  const context: RuleContext = {
    config,
    source: document,
    cst,
    // Protected regions drive range-safety checks only; no full-document rule
    // reads them, so avoid walking the whole CST here.
    protectedRanges: new Map(),
    comments: analyzeComments(cst, document),
    metadata: { compositionFunctions: DEFAULT_COMPOSITION_FUNCTIONS },
    diagnostics: sink,
  };

  const doc = formatNode(cst.root, context, RULE_DISPATCH);
  const rendered = printDoc(doc, {
    printWidth: config.printWidth,
    tabWidth: config.tabWidth,
    useTabs: config.useTabs,
    endOfLine: renderLineEnding(config.endOfLine, document.dominantLineEnding()),
  });

  return makeResult(source, rendered, [...diagnostics, ...emittedDiagnostics], analysis);
}

function makeResult(
  source: string,
  formatted: string,
  diagnostics: readonly FormatDiagnostic[],
  analysis: SyntaxAnalysis,
): FormatResult {
  return {
    formatted,
    changed: formatted !== source,
    diagnostics,
    metadata: {
      parserErrors: analysis.parserErrors,
      partial: analysis.hasErrors,
      parserVersion: PARSER_VERSION,
      formatterVersion: FORMATTER_VERSION,
    },
  };
}

function assertStringSource(source: unknown): asserts source is string {
  if (typeof source !== "string") {
    throw new FormatterInternalError("source must be a string");
  }
}

function guard<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (
      error instanceof FormatterConfigError ||
      error instanceof FormatterInternalError ||
      error instanceof FormatterParserError
    ) {
      throw error;
    }
    throw new FormatterInternalError("Formatter failed unexpectedly", { cause: error });
  }
}
