import type { SemanticMetadata } from "../rules/types";

/**
 * Composition functions recognized by Strudel. This is syntax-level metadata,
 * not a semantic analysis result: it only names common composition entry
 * points so layout rules can apply consistent, optional hints. Unknown or
 * user-defined functions must always fall back to the generic rules.
 *
 * Keep this list in one place. Rules must consult
 * `context.metadata.compositionFunctions` (or `isCompositionFunction`) rather
 * than repeating these names.
 */
export const DEFAULT_COMPOSITION_FUNCTION_NAMES: readonly string[] = Object.freeze([
  "stack",
  "cat",
  "sequence",
  "arrange",
  "slowcat",
  "timeCat",
  "polymeter",
  "layer",
  "pure",
  "silence",
]);

export const DEFAULT_COMPOSITION_FUNCTIONS: ReadonlySet<string> = new Set(
  DEFAULT_COMPOSITION_FUNCTION_NAMES,
);

export function isCompositionFunction(
  name: string,
  metadata: SemanticMetadata = {},
): boolean {
  const functions = metadata.compositionFunctions ?? DEFAULT_COMPOSITION_FUNCTIONS;
  return functions.has(name);
}
