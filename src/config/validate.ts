import { FormatterConfigError } from "../api/errors";
import { VALID_PROFILES } from "./defaults";
import type { FormatConfig, PartialFormatConfig } from "./schema";

const TOP_LEVEL_KEYS = new Set<keyof FormatConfig>([
  "tabWidth",
  "useTabs",
  "printWidth",
  "quoteStyle",
  "semi",
  "trailingComma",
  "bracketSpacing",
  "bracketSameLine",
  "arrowParens",
  "endOfLine",
  "chainStyle",
  "multilineCalls",
  "blankLines",
  "miniNotation",
  "errorPolicy",
  "profile",
]);

const BLANK_LINE_KEYS = new Set<keyof FormatConfig["blankLines"]>([
  "maxConsecutive",
  "preserveTopLevel",
]);

const MINI_NOTATION_KEYS = new Set<keyof FormatConfig["miniNotation"]>([
  "preserveContent",
]);

const QUOTE_STYLES: readonly FormatConfig["quoteStyle"][] = [
  "preserve",
  "single",
  "double",
];
const TRAILING_COMMA_VALUES: readonly FormatConfig["trailingComma"][] = [
  "none",
  "es5",
  "all",
];
const ARROW_PARENS_VALUES: readonly FormatConfig["arrowParens"][] = [
  "always",
  "avoid",
];
const END_OF_LINE_VALUES: readonly FormatConfig["endOfLine"][] = [
  "lf",
  "crlf",
  "auto",
];
const CHAIN_STYLE_VALUES: readonly FormatConfig["chainStyle"][] = [
  "preserve",
  "leading-dot",
  "compact",
];
const MULTILINE_CALL_VALUES: readonly FormatConfig["multilineCalls"][] = [
  "auto",
  "always",
  "never",
];
const ERROR_POLICY_VALUES: readonly FormatConfig["errorPolicy"][] = [
  "strict",
  "safe",
  "best-effort",
];

function fail(path: string, message: string): never {
  throw new FormatterConfigError(`${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertKnownKeys(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) fail(path, `unknown option "${key}"`);
  }
}

function assertInteger(value: unknown, path: string, min: number, max: number): void {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    fail(path, "must be an integer");
  }
  if (value < min || value > max) {
    fail(path, `must be between ${min} and ${max}`);
  }
}

function assertBoolean(value: unknown, path: string): void {
  if (typeof value !== "boolean") fail(path, "must be a boolean");
}

function assertEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
): asserts value is T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    fail(path, `must be one of ${allowed.join(", ")}`);
  }
}

export function assertValidConfigInput(
  input: unknown,
): asserts input is PartialFormatConfig | undefined {
  if (input === undefined) return;
  if (!isRecord(input)) fail("config", "must be an object");

  assertKnownKeys(input, TOP_LEVEL_KEYS, "config");

  if ("tabWidth" in input) assertInteger(input.tabWidth, "tabWidth", 1, 16);
  if ("useTabs" in input) assertBoolean(input.useTabs, "useTabs");
  if ("printWidth" in input) assertInteger(input.printWidth, "printWidth", 20, 1000);
  if ("quoteStyle" in input) {
    assertEnum(input.quoteStyle, QUOTE_STYLES, "quoteStyle");
  }
  if ("semi" in input) assertBoolean(input.semi, "semi");
  if ("trailingComma" in input) {
    assertEnum(input.trailingComma, TRAILING_COMMA_VALUES, "trailingComma");
  }
  if ("bracketSpacing" in input) {
    assertBoolean(input.bracketSpacing, "bracketSpacing");
  }
  if ("bracketSameLine" in input) {
    assertBoolean(input.bracketSameLine, "bracketSameLine");
  }
  if ("arrowParens" in input) {
    assertEnum(input.arrowParens, ARROW_PARENS_VALUES, "arrowParens");
  }
  if ("endOfLine" in input) assertEnum(input.endOfLine, END_OF_LINE_VALUES, "endOfLine");
  if ("chainStyle" in input) assertEnum(input.chainStyle, CHAIN_STYLE_VALUES, "chainStyle");
  if ("multilineCalls" in input) {
    assertEnum(input.multilineCalls, MULTILINE_CALL_VALUES, "multilineCalls");
  }
  if ("errorPolicy" in input) {
    assertEnum(input.errorPolicy, ERROR_POLICY_VALUES, "errorPolicy");
  }
  if ("profile" in input) assertEnum(input.profile, VALID_PROFILES, "profile");

  if ("blankLines" in input) {
    if (!isRecord(input.blankLines)) fail("blankLines", "must be an object");
    assertKnownKeys(input.blankLines, BLANK_LINE_KEYS, "blankLines");
    if ("maxConsecutive" in input.blankLines) {
      assertInteger(input.blankLines.maxConsecutive, "blankLines.maxConsecutive", 0, 10);
    }
    if ("preserveTopLevel" in input.blankLines) {
      assertBoolean(input.blankLines.preserveTopLevel, "blankLines.preserveTopLevel");
    }
  }

  if ("miniNotation" in input) {
    if (!isRecord(input.miniNotation)) fail("miniNotation", "must be an object");
    assertKnownKeys(input.miniNotation, MINI_NOTATION_KEYS, "miniNotation");
    if (
      "preserveContent" in input.miniNotation &&
      input.miniNotation.preserveContent !== true
    ) {
      fail("miniNotation.preserveContent", "only true is supported in v1");
    }
  }
}
