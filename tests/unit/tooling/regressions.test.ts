import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(__dirname, "../../../..");

test("check-commands regression: real recipe passes and unmatched script fails", () => {
  const gate = spawnSync("make", ["check-commands"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(gate.status, 0, gate.stderr);

  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "check-commands-"));
  try {
    fs.writeFileSync(
      path.join(temporary, "package.json"),
      JSON.stringify({ scripts: { build: "tsc", "phase2:bench": "node bench.js" } }),
    );
    fs.writeFileSync(path.join(temporary, "Makefile"), "build:\n\t@echo ok\n");

    const result = spawnSync(
      process.execPath,
      [path.join(ROOT, "scripts/check-commands.js"), temporary],
      { cwd: ROOT, encoding: "utf8" },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /phase2:bench/);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

test("packaging regression: tarball includes .build/package.json and only distributable files", () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "strudel-pack-"));
  try {
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    const pack = spawnSync(
      npm,
      ["pack", "--pack-destination", temporary, "--ignore-scripts"],
      { cwd: ROOT, encoding: "utf8" },
    );
    assert.equal(pack.status, 0, pack.stderr);

    const tarball = fs.readdirSync(temporary).find((name) => name.endsWith(".tgz"));
    assert.ok(tarball, "npm pack did not produce a tarball");

    const listing = spawnSync("tar", ["-tzf", path.join(temporary, tarball!)], {
      encoding: "utf8",
    });
    assert.equal(listing.status, 0, listing.stderr);

    const paths = listing.stdout.split(/\r?\n/).filter(Boolean);
    assert.ok(paths.includes("package/.build/package.json"));
    assert.ok(paths.includes("package/.build/src/index.js"));
    assert.ok(paths.includes("package/.build/lsp/format-adapter.js"));
    assert.equal(
      paths.some(
        (entry) =>
          entry.startsWith("package/tests/") || entry.startsWith("package/benchmarks/"),
      ),
      false,
    );
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});
