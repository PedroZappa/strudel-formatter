#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const planPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '..', 'docs', 'IMPLEMENTATION_PLAN.md');

const lines = fs.readFileSync(planPath, 'utf8').split(/\r?\n/);
let phase = '';
let section = '';

for (let index = 0; index < lines.length; index += 1) {
  const line = lines[index];

  if (line.startsWith('## ')) {
    phase = line.slice(3).trim();
    section = '';
  }
  if (line.startsWith('### ')) {
    section = line.slice(4).trim();
  }

  const task = line.match(/^\s*[-*]\s+\[\s*\]\s+(.+?)\s*$/);
  if (!task) {
    continue;
  }

  const location = [phase, section].filter(Boolean).join(' / ');
  console.log(`Next task — ${location} (line ${index + 1})`);
  console.log(`  ${task[1]}`);
  console.log(`\nMark it [x] in ${path.relative(process.cwd(), planPath)} when its verification is recorded.`);
  process.exit(0);
}

console.log(`No unchecked tasks remain in ${path.relative(process.cwd(), planPath)}.`);
