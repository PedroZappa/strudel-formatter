"use strict";

const fs = require("node:fs");
const path = require("node:path");

const baseFile = process.argv[2];
const candidateFile = process.argv[3];
const thresholdPercent = Number(process.argv[4] ?? 5);

if (!baseFile || !candidateFile) {
  console.error("Usage: node benchmarks/compare-performance.js <base.json> <candidate.json> [thresholdPercent]");
  process.exit(2);
}

const base = JSON.parse(fs.readFileSync(baseFile, "utf8"));
const candidate = JSON.parse(fs.readFileSync(candidateFile, "utf8"));

const byName = new Map(candidate.workloads.map((workload) => [workload.name, workload]));
const changes = [];

for (const baseWorkload of base.workloads) {
  const candidateWorkload = byName.get(baseWorkload.name);
  if (!candidateWorkload) continue;

  for (const metric of ["p50Ms", "p95Ms", "p99Ms"]) {
    const before = baseWorkload.timingMs[metric];
    const after = candidateWorkload.timingMs[metric];
    if (before <= 0) continue;
    const changePercent = ((after - before) / before) * 100;
    if (Math.abs(changePercent) >= thresholdPercent) {
      changes.push({
        workload: baseWorkload.name,
        metric,
        before,
        after,
        changePercent,
      });
    }
  }
}

if (changes.length === 0) {
  console.log(`No percentile changes above ${thresholdPercent}%.`);
} else {
  console.log(`Percentile changes above ${thresholdPercent}%:`);
  for (const change of changes) {
    console.log(
      `${change.workload} ${change.metric}: ${change.before.toFixed(2)} -> ${change.after.toFixed(2)} (${change.changePercent.toFixed(1)}%)`,
    );
  }
}