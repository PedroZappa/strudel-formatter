import { DEFAULT_FORMAT_CONFIG } from "./defaults";
import { PROFILE_PRESETS } from "./profiles";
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

  const profile = input?.profile ?? "standard";
  const preset = PROFILE_PRESETS[profile] ?? {};

  const merged: PartialFormatConfig = {
    ...preset,
    ...input,
    blankLines: {
      ...preset.blankLines,
      ...input?.blankLines,
    },
    miniNotation: {
      ...preset.miniNotation,
      ...input?.miniNotation,
    },
  };

  return Object.freeze({
    ...DEFAULT_FORMAT_CONFIG,
    ...merged,
    blankLines: Object.freeze({
      ...DEFAULT_FORMAT_CONFIG.blankLines,
      ...merged.blankLines,
    }),
    miniNotation: Object.freeze({
      ...DEFAULT_FORMAT_CONFIG.miniNotation,
      ...merged.miniNotation,
    }),
  });
}

// Each layer applies its own profile preset before its explicit options. A
// per-request profile therefore overrides instance options, while explicit
// request options still win over the request's preset.
export function resolveConfigLayers(
  ...inputs: readonly (PartialFormatConfig | undefined)[]
): ResolvedFormatConfig {
  let resolved = resolveConfig();

  for (const input of inputs) {
    if (!input) continue;
    const preset = input.profile
      ? PROFILE_PRESETS[input.profile] ?? {}
      : {};

    resolved = resolveConfig({
      ...resolved,
      ...preset,
      ...input,
      blankLines: {
        ...resolved.blankLines,
        ...preset.blankLines,
        ...input.blankLines,
      },
      miniNotation: {
        ...resolved.miniNotation,
        ...preset.miniNotation,
        ...input.miniNotation,
      },
    });
  }

  return resolved;
}
