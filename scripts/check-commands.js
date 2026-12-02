#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '..');

const packagePath = path.join(root, 'package.json');
const makefilePath = path.join(root, 'Makefile');

const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const scripts = Object.keys(pkg.scripts || {});

const lines = fs.readFileSync(makefilePath, 'utf8').split(/\r?\n/);
const targets = new Set(
  lines
    .map((line) => (line.match(/^([A-Za-z0-9_-]+):/) || [])[1])
    .filter(Boolean),
);

const missing = scripts.filter((script) => !targets.has(script.replace(/:/g, '-')));

if (missing.length > 0) {
  console.error('Missing Makefile targets for npm scripts: ' + missing.join(', '));
  process.exit(1);
}

console.log('All npm scripts have Makefile targets');
