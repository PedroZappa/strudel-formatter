# Phase 0 benchmark datasets

These 12 files are the parser-only baseline workloads defined in `SPEC.md` §13.3.

`phase0-parse-baseline.js` reads them directly so every run measures identical source text. They are intentionally stored as files rather than generated inside the benchmark process.

`incomplete-source.strdl` and `syntax-error-heavy.strdl` contain intentionally malformed Strudel source. Do not “fix” them.

Formatter benchmarks should reuse these datasets and record formatter latency separately from parser latency. Phase 0/1 use `phase0-parse-baseline.js` and `phase1-noop-format-baseline.js`; Phase 2 uses `phase2-format-baseline.js`, which measures the full formatter in one isolated child process per workload and records SPEC §13.1 P95 budget outcomes.
