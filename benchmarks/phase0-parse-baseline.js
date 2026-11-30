"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Parser = require("tree-sitter");
const Strudel = require("tree-sitter-strudel");

const ITERATIONS = Number(process.env.PHASE0_BENCH_ITERATIONS ?? 50);
const WARMUP = 5;
const RESULTS_DIR = path.join(__dirname, "results");
const RESULTS_FILE = path.join(RESULTS_DIR, "phase0-parse-baseline.json");

const DATASETS_DIR = path.join(__dirname, "datasets");
const DATASET_FILES = [
  "small.strdl",
  "large-composition.strdl",
  "deeply-nested-calls.strdl",
  "long-method-chains.strdl",
  "large-mini-notation.strdl",
  "many-independent-patterns.strdl",
  "large-arrays-and-objects.strdl",
  "comment-heavy.strdl",
  "incomplete-source.strdl",
  "syntax-error-heavy.strdl",
  "long-multiline-expressions.strdl",
  "real-world.strdl",
];

const workloads = Object.fromEntries(
  DATASET_FILES.map((file) => [
    path.basename(file, ".strdl"),
    fs.readFileSync(path.join(DATASETS_DIR, file), "utf8"),
  ]),
);

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = samples.reduce((total, value) => total + value, 0);
  const mean = samples.length === 0 ? 0 : sum / samples.length;
  const variance =
    samples.length === 0
      ? 0
      : samples.reduce((total, value) => total + (value - mean) ** 2, 0) / samples.length;

  return {
    iterations: samples.length,
    minMs: sorted[0] ?? 0,
    p50Ms: percentile(sorted, 0.5),
    p95Ms: percentile(sorted, 0.95),
    p99Ms: percentile(sorted, 0.99),
    maxMs: sorted[sorted.length - 1] ?? 0,
    meanMs: mean,
    stddevMs: Math.sqrt(variance),
    throughputPerSecond: mean > 0 ? 1000 / mean : 0,
  };
}

function measure(name, source) {
  const parser = new Parser();
  parser.setLanguage(Strudel);

  for (let i = 0; i < WARMUP; i += 1) parser.parse(source);

  const samples = [];
  let lastError = false;
  let lastRootType = null;

  for (let i = 0; i < ITERATIONS; i += 1) {
    const started = process.hrtime.bigint();
    const tree = parser.parse(source);
    const elapsed = Number(process.hrtime.bigint() - started) / 1e6;
    samples.push(elapsed);
    lastError = tree.rootNode.hasError;
    lastRootType = tree.rootNode.type;
    tree.delete?.();
  }

  const lines = source.split(/\r?\n/).length;

  return {
    name,
    characteristics: {
      sourceUtf16Length: source.length,
      sourceBytes: Buffer.byteLength(source, "utf8"),
      lineCount: lines,
      rootType: lastRootType,
      rootHasError: lastError,
    },
    timingMs: summarize(samples),
    peakRssBytes: process.resourceUsage().maxRSS * 1024,
  };
}

function main() {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  const results = {
    generatedAt: new Date().toISOString(),
    scope: "parser-only baseline; formatter does not exist yet",
    hardware: {
      platform: process.platform,
      arch: process.arch,
      cpus: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      node: process.version,
    },
    versions: {
      treeSitter: require("tree-sitter/package.json").version,
      parser: require("tree-sitter-strudel/package.json").version,
      parserLicense: require("tree-sitter-strudel/package.json").license,
    },
    method: {
      warmupIterations: WARMUP,
      iterations: ITERATIONS,
      note: "Measures parser.parse() only. Formatter latency must be measured separately after Phase 1.",
    },
    workloads: Object.entries(workloads).map(([name, source]) => measure(name, source)),
  };

  fs.writeFileSync(RESULTS_FILE, `${JSON.stringify(results, null, 2)}\n`);

  console.log(`Phase 0 parser baseline written to ${path.relative(process.cwd(), RESULTS_FILE)}`);
  for (const workload of results.workloads) {
    console.log(
      `- ${workload.name}: p50=${workload.timingMs.p50Ms.toFixed(3)}ms p95=${workload.timingMs.p95Ms.toFixed(3)}ms lines=${workload.characteristics.lineCount}`,
    );
  }
}

main();
