"use strict";

const fs = require("node:fs");
const path = require("node:path");
const Parser = require("tree-sitter");
const Strudel = require("tree-sitter-strudel");

const nodeTypes = require("tree-sitter-strudel/src/node-types.json");

const OUTPUT_DIR = path.join(__dirname, "phase0-output");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "parser-probe.json");
const NODE_TYPES_FILE = path.join(OUTPUT_DIR, "node-types-summary.json");

const samples = {
  chain: '$: note("c3 e3 g3").gain(0.7).lpf(1200)',
  nestedCalls:
    'stack(\n  s("[bd bd] [~ bd]"),\n  s("hh*8"),\n  note("<c3 e3 g3>")\n)',
  operators: "const x = (a + b * 2) / 4; bpm = 120",
  blocks: "function kick(n) {\n  return s(`bd:${n}`);\n}",
  comments: '// leading\ns("bd sd") /* trailing */\n-- tidal comment',
  modules: 'import { note as n } from "strudel";\nexport default n("c3")',
  unicode: '$: note("c3") // 😀 accenté',
  crlf: '$: s("bd")\r\n$: s("hh")',
  incompleteString: 's("bd',
  incompleteCall: 'stack(\n  s("bd"),\n  s(',
  unfinishedSoundCall: 'note("c3 e3").sound(',
  missingParen: 'note("c3 e3").sound("sawtooth"',
  incompleteArrow: "const f = x =>",
};

function nodeSummary(node) {
  return {
    type: node.type,
    named: node.isNamed,
    error: node.isError,
    missing: node.isMissing,
    hasError: node.hasError,
    startUtf16: node.startIndex,
    endUtf16: node.endIndex,
    startPosition: {
      row: node.startPosition.row,
      utf16Column: node.startPosition.column,
    },
    endPosition: {
      row: node.endPosition.row,
      utf16Column: node.endPosition.column,
    },
    text: node.text.length > 200 ? `${node.text.slice(0, 197)}...` : node.text,
    fields: fieldSummary(node),
    children: [],
  };
}

function fieldSummary(node) {
  const fields = {};

  for (let index = 0; index < node.childCount; index += 1) {
    const fieldName = node.fieldNameForChild(index);
    if (!fieldName) continue;

    const child = node.child(index);
    if (!child) continue;

    if (!fields[fieldName]) fields[fieldName] = [];
    fields[fieldName].push(child.type);
  }

  return fields;
}

function buildTree(node, maxDepth = 12, depth = 0) {
  const summary = nodeSummary(node);
  if (depth >= maxDepth) {
    summary.truncated = true;
    return summary;
  }

  for (let index = 0; index < node.childCount; index += 1) {
    const child = node.child(index);
    if (child) summary.children.push(buildTree(child, maxDepth, depth + 1));
  }

  return summary;
}

function collectTypes(node, types) {
  types.add(`${node.isNamed ? "" : "^"}${node.type}`);
  for (let index = 0; index < node.childCount; index += 1) {
    const child = node.child(index);
    if (child) collectTypes(child, types);
  }
}

function parseSample(parser, name, source) {
  const tree = parser.parse(source);
  const types = new Set();
  collectTypes(tree.rootNode, types);

  return {
    name,
    source,
    sourceUtf16Length: source.length,
    sourceCodePointLength: [...source].length,
    sourceBytes: Buffer.byteLength(source, "utf8"),
    rootHasError: tree.rootNode.hasError,
    rootString: tree.rootNode.toString(),
    observedNodeTypes: [...types].sort(),
    tree: buildTree(tree.rootNode),
  };
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const parser = new Parser();
  parser.setLanguage(Strudel);

  const results = {
    generatedAt: new Date().toISOString(),
    runtime: {
      node: process.version,
      treeSitter: require("tree-sitter/package.json").version,
      parser: require("tree-sitter-strudel/package.json").version,
      parserPackageLicense: require("tree-sitter-strudel/package.json").license,
    },
    languageVersion: Strudel.version ?? null,
    samples: Object.entries(samples).map(([name, source]) =>
      parseSample(parser, name, source),
    ),
  };

  const named = nodeTypes.filter((item) => item.named);
  const summary = {
    totalTypes: nodeTypes.length,
    namedTypes: named.map((item) => item.type).sort(),
    rootTypes: nodeTypes.filter((item) => item.root).map((item) => item.type),
    fieldNames: [
      ...new Set(named.flatMap((item) => Object.keys(item.fields ?? {}))),
    ].sort(),
  };

  fs.copyFileSync(
    require.resolve("tree-sitter-strudel/src/node-types.json"),
    path.join(OUTPUT_DIR, "node-types.json"),
  );
  fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(results, null, 2)}\n`);
  fs.writeFileSync(NODE_TYPES_FILE, `${JSON.stringify(summary, null, 2)}\n`);

  console.log("Phase 0 parser probe complete");
  console.log(`Parser: tree-sitter-strudel@${results.runtime.parser}`);
  console.log(`Runtime: tree-sitter@${results.runtime.treeSitter}`);
  console.log(`Node types: ${summary.totalTypes} total, ${summary.namedTypes.length} named`);
  console.log(`Field names: ${summary.fieldNames.length}`);
  console.log(`Wrote: ${path.relative(process.cwd(), OUTPUT_FILE)}`);
  console.log(`Wrote: ${path.relative(process.cwd(), NODE_TYPES_FILE)}`);

  for (const sample of results.samples) {
    console.log(
      `- ${sample.name}: hasError=${sample.rootHasError}, types=${sample.observedNodeTypes.length}`,
    );
  }
}

main();
