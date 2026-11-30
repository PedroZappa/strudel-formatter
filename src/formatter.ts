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
import { mergeConfigInputs, resolveConfig } from "./config/resolve";
import type {
  PartialFormatConfig,
  ResolvedFormatConfig,
} from "./config/schema";
import { printDoc } from "./layout/printer";
import { createCstView } from "./parser/cst-view";
import { PARSER_VERSION, parseStrudel } from "./parser/strudel-parser";
import { createBootstrapDispatch, formatNode } from "./rules/dispatch";
import type { DiagnosticSink, RuleContext } from "./rules/types";
import { assertValidSourceRange } from "./source/ranges";
import { createSourceDocument } from "./source/source-document";
import { renderLineEnding } from "./source/line-endings";
import { analyzeSyntaxErrors, type SyntaxAnalysis } from "./syntax/error-regions";
import type { ProtectedRegion } from "./syntax/protected-ranges";

import formatterPackage from "../package.json";

const FORMATTER_VERSION: string = formatterPackage.version;
const RULE_DISPATCH = createBootstrapDispatch();

export function createFormatter(options?: PartialFormatConfig): Formatter {
  const instanceConfig = resolveConfig(options);

  const format = (
    source: string,
    requestOptions?: PartialFormatConfig,
  ): FormatResult =>
    guard(() => {
      const config = requestOptions
        ? resolveConfig(mergeConfigInputs(instanceConfig, requestOptions))
        : instanceConfig;
      return formatDocument(source, config);
    });

  const formatRange = (
    source: string,
    range: SourceRange,
    requestOptions?: PartialFormatConfig,
  ): FormatResult =>
    guard(() => {
      assertStringSource(source);
      if (requestOptions) {
        resolveConfig(mergeConfigInputs(instanceConfig, requestOptions));
      }
      assertValidSourceRange(range, source.length);
      throw new FormatterInternalError(
        "Range formatting is not implemented until Phase 4",
      );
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
    protectedRanges: buildProtectedRangeMap(analysis.regions),
    comments: new Map(),
    metadata: {},
    diagnostics: sink,
  };

  const doc = formatNode(cst.root, context, RULE_DISPATCH);
  const rendered = printDoc(doc, {
    printWidth: config.printWidth,
    tabWidth: config.tabWidth,
    useTabs: config.useTabs,
    endOfLine: renderLineEnding(config.endOfLine, document.dominantLineEnding()),
  });

  if (rendered !== source) {
    throw new FormatterInternalError("Bootstrap formatter changed the source text");
  }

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

function buildProtectedRangeMap(
  regions: readonly ProtectedRegion[],
): ReadonlyMap<number, ProtectedRegion> {
  const map = new Map<number, ProtectedRegion>();
  for (const region of regions) {
    map.set(region.span.startUtf16, region);
  }
  return map;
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
