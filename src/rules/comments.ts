import { verbatim } from "../layout/builders";
import type { FormatRule } from "./types";

export const commentRule: FormatRule = (node) => verbatim(node.text);
