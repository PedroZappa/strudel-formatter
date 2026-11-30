export type DocLineKind = "soft" | "hard" | "empty";

export type Doc =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "line"; readonly kind: DocLineKind }
  | { readonly type: "concat"; readonly parts: readonly Doc[] }
  | {
      readonly type: "group";
      readonly contents: Doc;
      readonly breakParent?: boolean;
      readonly id?: string;
    }
  | { readonly type: "indent"; readonly contents: Doc }
  | { readonly type: "align"; readonly spaces: number; readonly contents: Doc }
  | {
      readonly type: "ifBreak";
      readonly broken: Doc;
      readonly flat: Doc;
      readonly groupId?: string;
    }
  | { readonly type: "lineSuffix"; readonly contents: Doc }
  | { readonly type: "lineSuffixBoundary" }
  | { readonly type: "verbatim"; readonly text: string };
