import type { PartialFormatConfig } from "./schema";

export const PROFILE_PRESETS: Readonly<
  Record<string, PartialFormatConfig>
> = Object.freeze({
  standard: Object.freeze({}),
  compact: Object.freeze({
    chainStyle: "compact",
    multilineCalls: "never",
    blankLines: Object.freeze({ maxConsecutive: 1 }),
  }),
  expanded: Object.freeze({
    chainStyle: "leading-dot",
    multilineCalls: "always",
  }),
  preserve: Object.freeze({
    chainStyle: "preserve",
  }),
});
