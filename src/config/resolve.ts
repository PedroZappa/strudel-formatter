import { DEFAULT_FORMAT_CONFIG } from "./defaults";
import type {
  PartialFormatConfig,
  ResolvedFormatConfig,
} from "./schema";
import { assertValidConfigInput } from "./validate";

export function mergeConfigInputs(
  base: ResolvedFormatConfig,
  override?: PartialFormatConfig,
): PartialFormatConfig {
  assertValidConfigInput(override);

  return {
    ...base,
    ...override,
    blankLines: {
      ...base.blankLines,
      ...override?.blankLines,
    },
    miniNotation: {
      ...base.miniNotation,
      ...override?.miniNotation,
    },
  };
}

export function resolveConfig(input?: PartialFormatConfig): ResolvedFormatConfig {
  assertValidConfigInput(input);

  return Object.freeze({
    ...DEFAULT_FORMAT_CONFIG,
    ...input,
    blankLines: Object.freeze({
      ...DEFAULT_FORMAT_CONFIG.blankLines,
      ...input?.blankLines,
    }),
    miniNotation: Object.freeze({
      ...DEFAULT_FORMAT_CONFIG.miniNotation,
      ...input?.miniNotation,
    }),
  });
}
