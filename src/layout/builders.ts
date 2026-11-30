import type { Doc } from "./doc";

export function text(value: string): Doc {
  return { type: "text", text: value };
}

export const softline: Doc = { type: "line", kind: "soft" };
export const hardline: Doc = { type: "line", kind: "hard" };
export const emptyLine: Doc = { type: "line", kind: "empty" };
export const lineSuffixBoundary: Doc = { type: "lineSuffixBoundary" };

export function concat(...parts: readonly Doc[]): Doc {
  return { type: "concat", parts };
}

export function group(
  contents: Doc,
  options: { breakParent?: boolean; id?: string } = {},
): Doc {
  return {
    type: "group",
    contents,
    ...(options.breakParent === undefined ? {} : { breakParent: options.breakParent }),
    ...(options.id === undefined ? {} : { id: options.id }),
  };
}

export function indent(contents: Doc): Doc {
  return { type: "indent", contents };
}

export function align(spaces: number, contents: Doc): Doc {
  return { type: "align", spaces, contents };
}

export function ifBreak(
  broken: Doc,
  flat: Doc,
  groupId?: string,
): Doc {
  return {
    type: "ifBreak",
    broken,
    flat,
    ...(groupId === undefined ? {} : { groupId }),
  };
}

export function lineSuffix(contents: Doc): Doc {
  return { type: "lineSuffix", contents };
}

export function verbatim(value: string): Doc {
  return { type: "verbatim", text: value };
}
