# Makefile — strudel-formatter
#
# Convenience wrapper around the pinned TypeScript toolchain, Node.js tests,
# probes and benchmarks. The Makefile groups and delegates; it never duplicates
# validation logic. Authoritative sources: SPEC.md, docs/ROADMAP.md, and
# package.json scripts (the command list; each script must have a matching Make
# target with ':' replaced by '-', enforced by `make check-commands`).
# Build output is disposable.
#
# Read-only inspection of this file needs no approval; changing it does.

#==============================================================================#
#                                  CONFIG                                      #
#==============================================================================#

# Directories
TEST_DIR := tests
DOCS_DIR := docs
BUILD_DIR := .build

# Tools. npm scripts own the underlying command lines; these variables select
# the runners and support overrides such as `make NPM=pnpm ...` where valid.
NODE ?= node
NPM ?= npm
HOST_OS := $(shell uname -s)
BROWSER ?= $(if $(filter Darwin,$(HOST_OS)),open,xdg-open)

# Test and benchmark inputs (override on the command line)
FILTER ?=
BENCH_PHASE0_ITERATIONS ?= 50
BENCH_PHASE1_ITERATIONS ?= 20
BENCH_BASE ?= benchmarks/results/phase6-performance.json
BENCH_CANDIDATE ?= benchmarks/results/phase6-performance.json
BENCH_THRESHOLD ?= 25

# Colors. tput is silenced when TERM is unset (for example in CI), leaving the
# escape sequences empty without polluting every make invocation with errors.
B = $(shell tput bold 2>/dev/null)
RED = $(shell tput setaf 1 2>/dev/null)
GRN = $(shell tput setaf 2 2>/dev/null)
YEL = $(shell tput setaf 3 2>/dev/null)
BLU = $(shell tput setaf 4 2>/dev/null)
MAG = $(shell tput setaf 5 2>/dev/null)
CYA = $(shell tput setaf 6 2>/dev/null)
D = $(shell tput sgr0 2>/dev/null)

# Message vars
_SUCCESS = [$(GRN)SUCCESS$(D)]
_INFO    = [$(BLU)INFO$(D)]

.PHONY: all build prepack typecheck test test-filtered next phase0-probe phase0-bench phase1-bench phase2-bench phase6-bench benchmarks bench-compare check-commands verify ci install-dev clean docs docs-open help

#==============================================================================#
#                                  RULES                                       #
#==============================================================================#

##@ Help

help:	## Display this help page
	@awk 'BEGIN {FS = ":.*##"; \
			printf "\n=> Usage:\n\tmake $(GRN)<target>$(D)\n"} \
		/^[a-zA-Z_0-9-]+:.*?##/ { \
			printf "\t$(GRN)%-18s$(D) %s\n", $$1, $$2 } \
		/^##@/ { \
			printf "\n=> %s\n", substr($$0, 5) } ' Makefile

##@ Testing

test:	## Run unit tests (npm test builds first)
	@echo "$(YEL)Running unit tests...$(D)"
	@$(NPM) test
	@echo "$(YEL)* $(_SUCCESS) Unit tests completed$(D)"

test-filtered: build	## Run tests matching FILTER=regex
	@echo "$(YEL)Running tests matching '$(FILTER)'...$(D)"
	@$(NODE) --test $(if $(FILTER),--test-name-pattern "$(FILTER)",) $(BUILD_DIR)/$(TEST_DIR)
	@echo "$(YEL)* $(_SUCCESS) Filtered tests completed$(D)"

##@ Verification

check-commands:	## Verify every package.json script has a matching Make target
	@echo "$(YEL)Checking command coverage...$(D)"
	@$(NODE) scripts/check-commands.js
	@echo "$(YEL)* $(_SUCCESS) Command coverage complete$(D)"

verify: typecheck test check-commands	## Run the local gate (types, tests, command coverage)

ci: verify	## Run the complete local CI gate

##@ Runtime & tooling

all: build	## Build project sources (default)

build:	## Compile TypeScript sources into .build/
	@echo "$(YEL)Building TypeScript sources...$(D)"
	@$(NPM) run build
	@echo "$(YEL)* $(_SUCCESS) Build completed$(D)"

prepack:	## Build distributable files before npm pack/publish
	@$(NPM) run prepack

typecheck:	## Type-check sources without emitting output
	@echo "$(YEL)Type-checking sources...$(D)"
	@$(NPM) run typecheck
	@echo "$(YEL)* $(_SUCCESS) Type check completed$(D)"

next:	## Print the next unchecked task from docs/IMPLEMENTATION_PLAN.md
	@$(NODE) scripts/next-todo.js

install-dev:	## Install pinned dependencies from package-lock.json
	@echo "$(YEL)Installing pinned dependencies...$(D)"
	@$(NPM) ci
	@echo "$(YEL)* $(_SUCCESS) Dependencies installed$(D)"

phase0-probe:	## Run the Phase 0 parser probe (writes spikes/phase0-output)
	@echo "$(YEL)Running Phase 0 parser probe...$(D)"
	@$(NPM) run phase0:probe
	@echo "$(YEL)* $(_SUCCESS) Phase 0 probe completed$(D)"

phase0-bench:	## Measure parser latency (BENCH_PHASE0_ITERATIONS override)
	@echo "$(YEL)Measuring parser latency...$(D)"
	@PHASE0_BENCH_ITERATIONS=$(BENCH_PHASE0_ITERATIONS) $(NPM) run phase0:bench
	@echo "$(YEL)* $(_SUCCESS) Phase 0 baseline updated$(D)"

phase1-bench:	## Measure no-op formatting latency (BENCH_PHASE1_ITERATIONS override)
	@echo "$(YEL)Measuring no-op formatting latency...$(D)"
	@PHASE1_BENCH_ITERATIONS=$(BENCH_PHASE1_ITERATIONS) $(NPM) run phase1:bench
	@echo "$(YEL)* $(_SUCCESS) Phase 1 baseline updated$(D)"

phase2-bench:	## Measure full formatter latency (updates committed baseline)
	@echo "$(YEL)Measuring full formatter latency...$(D)"
	@$(NPM) run phase2:bench
	@echo "$(YEL)* $(_SUCCESS) Phase 2 baseline updated$(D)"

phase6-bench:	## Run Phase 6 performance and reliability benchmark
	@echo "$(YEL)Measuring Phase 6 performance...$(D)"
	@$(NPM) run phase6:bench
	@echo "$(YEL)* $(_SUCCESS) Phase 6 benchmark completed$(D)"

benchmarks: phase0-bench phase1-bench	## Run all benchmark suites (updates committed baselines)

bench-compare:	## Fail if candidate P95/P99 regresses beyond BENCH_THRESHOLD%
	@$(NODE) benchmarks/compare-performance.js $(BENCH_BASE) $(BENCH_CANDIDATE) $(BENCH_THRESHOLD)

##@ Documentation

docs:	## List the project documentation in docs/
	@echo "$(YEL)Documentation in $(DOCS_DIR):$(D)"
	@cd "$(DOCS_DIR)" && ls -1 *.md

docs-open:	## Open the documentation index in a browser (BROWSER overrides the viewer)
	@$(BROWSER) "$(DOCS_DIR)/README.md"
	@echo "$(YEL)* $(_SUCCESS) Documentation viewer launched$(D)"

##@ Cleanup

clean:	## Remove build output and TypeScript metadata
	@echo "$(YEL)Removing build output...$(D)"
	$(RM) -r $(BUILD_DIR)/
	$(RM) *.tsbuildinfo
	@echo "$(YEL)* $(_SUCCESS) Build output removed$(D)"
