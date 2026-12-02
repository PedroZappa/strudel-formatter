# Benchmark datasets

The original 12 files are the parser-only baseline workloads defined in `SPEC.md` §13.3.

`phase0-parse-baseline.js` reads them directly so every run measures identical source text. They are intentionally stored as files rather than generated inside the benchmark process.

`incomplete-source.strdl` and `syntax-error-heavy.strdl` contain intentionally malformed Strudel source. Do not “fix” them.

Formatter benchmarks reuse these datasets and record formatter latency separately from parser latency. Phase 0/1 use `phase0-parse-baseline.js` and `phase1-noop-format-baseline.js`; Phase 2 uses `phase2-format-baseline.js`, which measures the full formatter in one isolated child process per workload and records SPEC §13.1 P95 budget outcomes.

## Large-document workloads (roadmap M4)

- `large-document-5000.strdl` — 5,000 lines, for the ≤5,000-line / 200 ms P95 tier.
- `large-document-10000.strdl` — 10,000 lines, for the ≤10,000-line / 500 ms P95 tier.

Both are deterministic, stored files built from the same composition and independent-pattern shapes as `large-composition.strdl` and `many-independent-patterns.strdl`. They parse without diagnostics and are measured by `phase6-performance.js` only; the Phase 0/1/2 parser and historical formatter baselines keep their original 12-file workload set. `phase6-performance.js` raises its per-worker timeout to 300 seconds so these workloads can complete at 30 iterations plus warmup.
