"use strict";

// Compare two phase6 result files. Only P50/P95/P99 regressions beyond the
// threshold fail the process; improvements are reported but never fail.
// Very fast workloads are below the noise floor and are ignored.

const fs = require("node:fs");

const baseFile = process.argv[2];
const candidateFile = process.argv[3];
const thresholdPercent = Number(process.argv[4] ?? 5);
const NOISE_FLOOR_MS = 5;

if (
  !baseFile ||
  !candidateFile ||
  !Number.isFinite(thresholdPercent) ||
  thresholdPercent <= 0
) {
  console.error(
    "Usage: node benchmarks/compare-performance.js <base.json> <candidate.json> [thresholdPercent]",
  );
  process.exit(2);
}

const base = JSON.parse(fs.readFileSync(baseFile, "utf8"));
const candidate = JSON.parse(fs.readFileSync(candidateFile, "utf8"));

const byName = new Map(candidate.workloads.map((workload) => [workload.name, workload]));
const changes = [];
const regressions = [];

for (const baseWorkload of base.workloads) {
  const candidateWorkload = byName.get(baseWorkload.name);
  if (!candidateWorkload) {
    console.error(`Missing workload in candidate report: ${baseWorkload.name}`);
    process.exit(1);
  }

  for (const metric of ["p50Ms", "p95Ms", "p99Ms"]) {
    const before = baseWorkload.timingMs[metric];
    const after = candidateWorkload.timingMs[metric];
    if (before <= 0 || Math.max(before, after) < NOISE_FLOOR_MS) continue;

    const changePercent = ((after - before) / before) * 100;
    if (Math.abs(changePercent) < thresholdPercent) continue;

    const change = { workload: baseWorkload.name, metric, before, after, changePercent };
    changes.push(change);
    if (changePercent >= thresholdPercent) regressions.push(change);
  }
}

if (changes.length === 0) {
  console.log(
    `No percentile changes above ${thresholdPercent}% (noise floor ${NOISE_FLOOR_MS} ms).`,
  );
} else {
  console.log(`Percentile changes above ${thresholdPercent}%:`);
  for (const change of changes) {
    console.log(
      `${change.workload} ${change.metric}: ${change.before.toFixed(2)} -> ${change.after.toFixed(2)} (${change.changePercent.toFixed(1)}%)`,
    );
  }
}

if (regressions.length > 0) {
  console.error(
    `${regressions.length} percentile regression(s) at or above ${thresholdPercent}%.`,
  );
  process.exit(1);
}

console.log(`No regressions above ${thresholdPercent}%.`);
