import { verbatim } from "../layout/builders";
import type { CstNode } from "../parser/cst-types";
import type { FormatRule } from "./types";

export const noopRule: FormatRule = (node: CstNode) => verbatim(node.text);
