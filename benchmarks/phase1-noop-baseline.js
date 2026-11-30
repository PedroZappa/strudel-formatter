"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ITERATIONS = Number(process.env.PHASE1_BENCH_ITERATIONS ?? 20);
const WARMUP = 3;
const RESULTS_DIR = path.join(__dirname, "results");
const RESULTS_FILE = path.join(RESULTS_DIR, "phase1-noop-format-baseline.json");
const BUILD_ENTRY = path.join(__dirname, "..", ".build", "src", "index.js");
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

function measure(formatter, name, source) {
  for (let i = 0; i < WARMUP; i += 1) formatter.format(source);

  const samples = [];
  let lastResult = null;

  for (let i = 0; i < ITERATIONS; i += 1) {
    const started = process.hrtime.bigint();
    lastResult = formatter.format(source);
    samples.push(Number(process.hrtime.bigint() - started) / 1e6);
  }

  return {
    name,
    characteristics: {
      sourceUtf16Length: source.length,
      sourceBytes: Buffer.byteLength(source, "utf8"),
      lineCount: source.split(/\r?\n/).length,
      changed: lastResult.changed,
      diagnosticCount: lastResult.diagnostics.length,
      partial: lastResult.metadata.partial,
    },
    timingMs: summarize(samples),
    peakRssBytes: process.resourceUsage().maxRSS * 1024,
  };
}

function main() {
  if (!fs.existsSync(BUILD_ENTRY)) {
    throw new Error(`Build output not found at ${BUILD_ENTRY}; run npm run build first.`);
  }

  const { createFormatter } = require(BUILD_ENTRY);
  const formatter = createFormatter();

  const workloads = Object.fromEntries(
    DATASET_FILES.map((file) => [
      path.basename(file, ".strdl"),
      fs.readFileSync(path.join(DATASETS_DIR, file), "utf8"),
    ]),
  );

  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  const results = {
    generatedAt: new Date().toISOString(),
    scope: "Phase 1 no-op formatter baseline; syntax rules are not implemented",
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
      formatter: require(path.join(__dirname, "..", "package.json")).version,
    },
    method: {
      warmupIterations: WARMUP,
      iterations: ITERATIONS,
      note:
        "Measures the full format() pipeline with no-op rules: parse, CST analysis, Doc construction, and print.",
    },
    workloads: Object.entries(workloads).map(([name, source]) =>
      measure(formatter, name, source),
    ),
  };

  fs.writeFileSync(RESULTS_FILE, `${JSON.stringify(results, null, 2)}\n`);

  console.log(
    `Phase 1 no-op formatter baseline written to ${path.relative(process.cwd(), RESULTS_FILE)}`,
  );
  for (const workload of results.workloads) {
    console.log(
      `- ${workload.name}: p50=${workload.timingMs.p50Ms.toFixed(3)}ms p95=${workload.timingMs.p95Ms.toFixed(3)}ms lines=${workload.characteristics.lineCount}`,
    );
  }
}

main();
