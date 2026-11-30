import type { FormatConfig, ResolvedFormatConfig } from "./schema";

export const VALID_PROFILES: readonly FormatConfig["profile"][] = [
  "standard",
  "compact",
  "expanded",
  "preserve",
];

export const DEFAULT_FORMAT_CONFIG: ResolvedFormatConfig = Object.freeze({
  tabWidth: 2,
  useTabs: false,
  printWidth: 100,
  quoteStyle: "preserve",
  semi: false,
  trailingComma: "all",
  bracketSpacing: true,
  bracketSameLine: false,
  arrowParens: "always",
  endOfLine: "auto",
  chainStyle: "leading-dot",
  multilineCalls: "auto",
  blankLines: Object.freeze({
    maxConsecutive: 2,
    preserveTopLevel: true,
  }),
  miniNotation: Object.freeze({
    preserveContent: true as const,
  }),
  errorPolicy: "safe",
  profile: "standard",
});
