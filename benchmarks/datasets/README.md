# Phase 0 benchmark datasets

These 12 files are the parser-only baseline workloads defined in `SPEC.md` §13.3.

`phase0-parse-baseline.js` reads them directly so every run measures identical source text. They are intentionally stored as files rather than generated inside the benchmark process.

`incomplete-source.strdl` and `syntax-error-heavy.strdl` contain intentionally malformed Strudel source. Do not “fix” them.

Formatter benchmarks should reuse these datasets and record formatter latency separately from parser latency once Phase 1 exists.
