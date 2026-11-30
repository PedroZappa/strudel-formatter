export interface FormatConfig {
  tabWidth: number;
  useTabs: boolean;
  printWidth: number;

  quoteStyle: "preserve" | "single" | "double";

  semi: boolean;
  trailingComma: "none" | "es5" | "all";
  bracketSpacing: boolean;
  bracketSameLine: boolean;
  arrowParens: "always" | "avoid";
  endOfLine: "lf" | "crlf" | "auto";

  chainStyle: "preserve" | "leading-dot" | "compact";
  multilineCalls: "auto" | "always" | "never";

  blankLines: {
    maxConsecutive: number;
    preserveTopLevel: boolean;
  };

  miniNotation: {
    preserveContent: true;
  };

  errorPolicy: "strict" | "safe" | "best-effort";
  profile: "standard" | "compact" | "expanded" | "preserve";
}

export type PartialFormatConfig = Partial<
  Omit<FormatConfig, "blankLines" | "miniNotation">
> & {
  blankLines?: Partial<FormatConfig["blankLines"]>;
  miniNotation?: Partial<FormatConfig["miniNotation"]>;
};

export type ResolvedFormatConfig = Readonly<
  Omit<FormatConfig, "blankLines" | "miniNotation">
> & {
  readonly blankLines: Readonly<FormatConfig["blankLines"]>;
  readonly miniNotation: Readonly<FormatConfig["miniNotation"]>;
};
