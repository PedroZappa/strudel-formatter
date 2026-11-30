import Parser = require("tree-sitter");
import Strudel = require("tree-sitter-strudel");

const parserPackage = require("tree-sitter-strudel/package.json") as { version: string };
const runtimePackage = require("tree-sitter/package.json") as { version: string };

export const PARSER_VERSION: string = parserPackage.version;
export const TREE_SITTER_VERSION: string = runtimePackage.version;

export function parseStrudel(source: string): Parser.Tree {
  try {
    const parser = new Parser();
    parser.setLanguage(Strudel);
    return parser.parse(source);
  } catch (cause) {
    throw new Error("Unable to parse Strudel source with the pinned parser", { cause });
  }
}
