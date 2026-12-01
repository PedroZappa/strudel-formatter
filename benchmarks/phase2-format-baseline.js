"use strict";

// Phase 2 full-formatter baseline.
//
// Each workload runs in its own child process so measurements are independent
// and cumulative memory growth cannot influence later workloads. Budgets come
// from SPEC.md §13.1 and are applied by dataset line count. Missed budgets are
// recorded, not treated as harness failures: regression thresholds belong to
// Phase 6.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ITERATIONS = Number(process.env.PHASE2_BENCH_ITERATIONS ?? 30);
const WARMUP = Number(process.env.PHASE2_BENCH_WARMUP ?? 5);
const WORKER_TIMEOUT_MS = Number(process.env.PHASE2_BENCH_TIMEOUT_MS ?? 120_000);

const RESULTS_DIR = path.join(__dirname, "results");
const RESULTS_FILE = path.join(RESULTS_DIR, "phase2-format-baseline.json");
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

// SPEC.md §13.1. The first tier whose maxLines covers the dataset applies.
const BUDGETS = [
  { maxLines: 100, p95Ms: 10 },
  { maxLines: 1000, p95Ms: 50 },
  { maxLines: 5000, p95Ms: 200 },
  { maxLines: 10000, p95Ms: 500 },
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

function countLines(source) {
  if (source.length === 0) return 0;
  let count = 1;
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) count += 1;
  }
  if (source.endsWith("\n")) count -= 1;
  return count;
}

function budgetFor(lineCount) {
  return BUDGETS.find((budget) => lineCount <= budget.maxLines) ?? null;
}

function runWorker(file) {
  const child = spawnSync(process.execPath, ["--expose-gc", __filename, "--worker", file], {
    encoding: "utf8",
    timeout: WORKER_TIMEOUT_MS,
    env: {
      ...process.env,
      PHASE2_BENCH_ITERATIONS: String(ITERATIONS),
      PHASE2_BENCH_WARMUP: String(WARMUP),
    },
  });

  if (child.error) throw child.error;
  if (child.status !== 0) {
    throw new Error(
      `workload ${file} failed with exit code ${child.status}\n${child.stderr || child.stdout}`,
    );
  }

  try {
    return JSON.parse(child.stdout);
  } catch (error) {
    throw new Error(`workload ${file} produced invalid JSON: ${error.message}\n${child.stdout}`);
  }
}

function measureWorkload(file) {
  const source = fs.readFileSync(path.join(DATASETS_DIR, file), "utf8");
  const { createFormatter } = require(BUILD_ENTRY);
  const formatter = createFormatter();

  for (let i = 0; i < WARMUP; i += 1) formatter.format(source);

  const samples = [];
  let lastResult = null;

  for (let i = 0; i < ITERATIONS; i += 1) {
    const started = process.hrtime.bigint();
    lastResult = formatter.format(source);
    samples.push(Number(process.hrtime.bigint() - started) / 1e6);
  }

  if (typeof global.gc === "function") global.gc();
  const memory = process.memoryUsage();

  return {
    file,
    name: path.basename(file, ".strdl"),
    characteristics: {
      sourceUtf16Length: source.length,
      sourceBytes: Buffer.byteLength(source, "utf8"),
      lineCount: countLines(source),
      changed: lastResult.changed,
      diagnosticCount: lastResult.diagnostics.length,
      partial: lastResult.metadata.partial,
    },
    timingMs: summarize(samples),
    memory: {
      heapUsedBytes: memory.heapUsed,
      rssBytes: memory.rss,
      peakRssBytes: process.resourceUsage().maxRSS * 1024,
    },
  };
}

function main() {
  if (!fs.existsSync(BUILD_ENTRY)) {
    throw new Error(`Build output not found at ${BUILD_ENTRY}; run npm run build first.`);
  }

  const workloads = DATASET_FILES.map((file) => {
    const workload = runWorker(file);
    const budget = budgetFor(workload.characteristics.lineCount);
    const met = budget === null ? null : workload.timingMs.p95Ms <= budget.p95Ms;

    return {
      ...workload,
      budget: budget === null ? { met } : { maxLines: budget.maxLines, p95Ms: budget.p95Ms, met },
    };
  });

  const covered = workloads.filter((workload) => workload.budget.maxLines !== undefined);
  const deviations = covered.filter((workload) => workload.budget.met === false);
  const uncoveredBudgets = BUDGETS.filter(
    (budget) => !covered.some((workload) => workload.budget.maxLines === budget.maxLines),
  );

  const results = {
    generatedAt: new Date().toISOString(),
    scope:
      "Phase 2 full formatter baseline; measures format() end to end on the 12 stored SPEC §13.3 datasets.",
    hardware: {
      platform: process.platform,
      arch: process.arch,
      cpuModel: os.cpus()[0]?.model ?? "unknown",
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
      isolation: "one child process per workload",
      warmupIterations: WARMUP,
      iterations: ITERATIONS,
      note:
        "Each workload runs warmup calls followed by timed format() calls in its own process. Budgets from SPEC §13.1 are applied by dataset line count; 5,000- and 10,000-line tiers have no dataset yet and remain Phase 6 work.",
    },
    budgets: BUDGETS,
    workloads,
    summary: {
      workloadCount: workloads.length,
      coveredTiers: covered.map((workload) => workload.budget.maxLines).filter((v, i, a) => a.indexOf(v) === i),
      passed: covered.length - deviations.length,
      deviations: deviations.map((workload) => ({
        name: workload.name,
        lineCount: workload.characteristics.lineCount,
        p95Ms: workload.timingMs.p95Ms,
        budgetMs: workload.budget.p95Ms,
      })),
      uncoveredTiers: uncoveredBudgets.map((budget) => ({
        maxLines: budget.maxLines,
        p95Ms: budget.p95Ms,
      })),
    },
  };

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(RESULTS_FILE, `${JSON.stringify(results, null, 2)}\n`);

  console.log(
    `Phase 2 format baseline written to ${path.relative(process.cwd(), RESULTS_FILE)}`,
  );
  console.log(
    `host: ${results.hardware.platform} ${results.hardware.arch}, ${results.hardware.cpuModel}, ` +
      `${results.hardware.cpus} cpus, node ${results.hardware.node}`,
  );
  console.log(
    `versions: tree-sitter ${results.versions.treeSitter}, parser ${results.versions.parser}, ` +
      `formatter ${results.versions.formatter}`,
  );

  for (const workload of workloads) {
    const target =
      workload.budget.maxLines === undefined
        ? "no tier"
        : `<=${workload.budget.maxLines} lines p95<${workload.budget.p95Ms}ms`;
    const status = workload.budget.met === null ? "n/a" : workload.budget.met ? "PASS" : "FAIL";
    console.log(
      `- ${workload.name.padEnd(28)} lines=${String(workload.characteristics.lineCount).padStart(4)} ` +
        `p50=${workload.timingMs.p50Ms.toFixed(2)}ms ` +
        `p95=${workload.timingMs.p95Ms.toFixed(2)}ms ` +
        `p99=${workload.timingMs.p99Ms.toFixed(2)}ms ` +
        `${target} ${status}`,
    );
  }

  console.log(
    `summary: ${results.summary.passed}/${covered.length} covered workloads within budget; ` +
      `${deviations.length} deviation(s) recorded`,
  );
  if (uncoveredBudgets.length > 0) {
    console.log(
      `uncovered tiers: ${uncoveredBudgets
        .map((budget) => `<=${budget.maxLines} lines`)
        .join(", ")} (Phase 6 work)`,
    );
  }
}

if (process.argv[2] === "--worker") {
  const file = process.argv[3];
  if (!file) throw new Error("usage: phase2-format-baseline.js --worker <dataset>");
  process.stdout.write(JSON.stringify(measureWorkload(file)));
} else {
  main();
}
