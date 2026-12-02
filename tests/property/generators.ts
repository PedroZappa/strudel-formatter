// Deterministic structured generators for property and fuzz tests.
// Seeds are fixed so a failing case can be reproduced exactly.

export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function pick<T>(rng: () => number, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)]!;
}

const BASE_EXPRESSIONS: readonly string[] = [
  'note("c3 e3 g3")',
  's("bd*2 hh*8")',
  "gain(0.7)",
  "lpf(1200)",
  "stack(note(\"c3\"), note(\"e3\"))",
  '[1, 2, 3]',
  "{ a: 1, b: 2 }",
  '`value ${note("c3")}`',
  "(x) => x + 1",
];

const CHAIN_STEPS: readonly string[] = [
  ".gain(0.7)",
  ".lpf(1200)",
  '.degradeBy(0.2)',
  ".room(0.3)",
];

function expression(rng: () => number, depth: number): string {
  let result = pick(rng, BASE_EXPRESSIONS);
  if (depth > 0 && rng() < 0.3) {
    result = `stack(${expression(rng, depth - 1)}, ${expression(rng, depth - 1)})`;
  }
  const steps = Math.floor(rng() * 3);
  for (let index = 0; index < steps; index += 1) {
    result += pick(rng, CHAIN_STEPS);
  }
  return result;
}

function statement(rng: () => number, index: number): string {
  const body = expression(rng, 1);
  switch (Math.floor(rng() * 5)) {
    case 0:
      return `$: ${body}`;
    case 1:
      return `let p${index} = ${body}`;
    case 2:
      return `function f${index}() { return ${body} }`;
    case 3:
      return `${body} // note ${index}`;
    default:
      return body;
  }
}

export function generateValidSource(rng: () => number): string {
  const count = 1 + Math.floor(rng() * 4);
  const statements: string[] = [];
  for (let index = 0; index < count; index += 1) {
    statements.push(statement(rng, index));
  }
  return `${statements.join(";\n")}\n`;
}

const MALFORMED_FRAGMENTS: readonly string[] = [
  'note("c3"',
  "const x = [1, 2",
  'const s = "unterminated',
  "foo(a,",
  "const x = 1 +",
  "const t = `unfinished ${",
  "if (x { foo() }",
  'stack(note("c3")',
  "a.b.",
  "const x = { a: 1",
  "let p = note(",
];

export function generateMalformedSource(rng: () => number): string {
  const count = 1 + Math.floor(rng() * 3);
  const fragments: string[] = [];
  for (let index = 0; index < count; index += 1) {
    fragments.push(pick(rng, MALFORMED_FRAGMENTS));
  }
  if (rng() < 0.5) fragments.push(generateValidSource(rng).trimEnd());
  return `${fragments.join("\n")}\n`;
}

export function generateStructuredSource(rng: () => number): string {
  return rng() < 0.6 ? generateValidSource(rng) : generateMalformedSource(rng);
}

const UNICODE_TOKENS: readonly string[] = ["é", "😀", "λ", "你好", "ñ"];

const UNBALANCED_FRAGMENTS: readonly string[] = [
  'note("c3',
  "const s = 'é😀",
  "const t = `hi 😀 ${",
  "foo(a,",
  "stack(note(\"c3\")",
  "[1, 2",
  "{ a: 1",
  "const x = 1 +",
  "a.b.",
  ")))",
  "}}}",
  "]]]",
  "if (x { foo() }",
  "const f = () => {",
];

export function generateLongChainSource(rng: () => number): string {
  const steps = 8 + Math.floor(rng() * 22);
  let source = 'note("c3 e3 g3")';
  for (let index = 0; index < steps; index += 1) {
    source += pick(rng, [".gain(0.7)", ".lpf(1200)", ".room(0.3)", ".degradeBy(0.2)"]);
  }
  return `${source}\n`;
}

export function generateNestedSource(rng: () => number, depth = 3): string {
  const build = (level: number): string => {
    if (level <= 0) return pick(rng, BASE_EXPRESSIONS);
    return pick(rng, [
      `stack(${build(level - 1)}, ${build(level - 1)})`,
      `[${build(level - 1)}, ${build(level - 1)}]`,
      `{ a: ${build(level - 1)} }`,
      `note("${pick(rng, UNICODE_TOKENS)}")`,
      ...BASE_EXPRESSIONS,
    ]);
  };
  return `const nested = ${build(depth)}\n`;
}

export function generateUnicodeSource(rng: () => number): string {
  const statements: string[] = [];
  const count = 1 + Math.floor(rng() * 3);
  for (let index = 0; index < count; index += 1) {
    statements.push(
      pick(rng, [
        `const s${index} = "pattern ${pick(rng, UNICODE_TOKENS)}"`,
        `// ${pick(rng, UNICODE_TOKENS)} comment ${index}`,
        `/* ${pick(rng, UNICODE_TOKENS)} */`,
        `$: note("${pick(rng, UNICODE_TOKENS)}")`,
        "const t = `hi ${note(\"c3\")}`",
      ]),
    );
  }
  return `${statements.join(";\n")}\n`;
}

export function generateUnbalancedSource(rng: () => number): string {
  const count = 1 + Math.floor(rng() * 3);
  const fragments: string[] = [];
  for (let index = 0; index < count; index += 1) {
    fragments.push(pick(rng, UNBALANCED_FRAGMENTS));
  }
  if (rng() < 0.5) fragments.push(generateValidSource(rng).trimEnd());
  return `${fragments.join("\n")}\n`;
}

export function withMixedLineEndings(source: string, rng: () => number): string {
  const lines = source.split(/\r?\n/);
  const endings: readonly string[] = ["\n", "\r\n", "\r"];
  let result = "";
  for (let index = 0; index < lines.length; index += 1) {
    result += lines[index];
    if (index < lines.length - 1 || source.endsWith("\n")) {
      result += pick(rng, endings);
    }
  }
  return result;
}

const FUZZ_CHARS: readonly string[] = [
  "a",
  " ",
  "\n",
  "\r\n",
  '"',
  "'",
  "`",
  "(",
  ")",
  "[",
  "]",
  "{",
  "}",
  "+",
  ".",
  "$",
  ":",
  "/",
  "*",
  "😀",
  "é",
  "\u0000",
];

export function generateCharSoup(rng: () => number): string {
  const length = Math.floor(rng() * 80);
  let source = "";
  for (let index = 0; index < length; index += 1) {
    source += pick(rng, FUZZ_CHARS);
  }
  return source;
}

export function generateFuzzSource(rng: () => number): string {
  switch (Math.floor(rng() * 8)) {
    case 0:
      return generateValidSource(rng);
    case 1:
      return generateMalformedSource(rng);
    case 2:
      return generateLongChainSource(rng);
    case 3:
      return generateNestedSource(rng);
    case 4:
      return generateUnicodeSource(rng);
    case 5:
      return generateUnbalancedSource(rng);
    case 6:
      return withMixedLineEndings(generateValidSource(rng), rng);
    default:
      return generateCharSoup(rng);
  }
}
