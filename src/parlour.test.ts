import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('index.html', 'utf8');
const match = html.match(/\/\* @PURE_LOGIC_START \*\/([\s\S]*?)\/\* @PURE_LOGIC_END \*\//);
assert.ok(match, 'Expected @PURE_LOGIC_START / @PURE_LOGIC_END block in index.html');

const context = vm.createContext({});
vm.runInContext(
  `${match[1]}
  this.__exports = {
    NUMBER_TRICK_CONSTANTS,
    buildNumberTrickSteps,
    CARD_TRICK_SETS,
    CUP_DIFFICULTIES,
    generateSwapPlan,
    MYSTIC_SYMBOLS,
    generateSymbolChart,
    MORE_TRICKS,
    filterTricks
  };`,
  context
);

const {
  NUMBER_TRICK_CONSTANTS,
  buildNumberTrickSteps,
  CARD_TRICK_SETS,
  CUP_DIFFICULTIES,
  generateSwapPlan,
  generateSymbolChart,
  MORE_TRICKS,
  filterTricks,
} = context.__exports;

test('number trick algebra holds for every constant and any starting number', () => {
  const constants: number[] = Array.from(NUMBER_TRICK_CONSTANTS);
  assert.ok(constants.length >= 6);
  for (const c of constants) {
    assert.equal(c % 2, 0, `Constant ${c} must be even`);
    const script = buildNumberTrickSteps(c);
    assert.equal(script.steps.length, 5);
    assert.equal(script.answer, c / 2);
    for (const x of [-12, 0, 1, 7, 42, 137]) {
      assert.equal((2 * x + c) / 2 - x, script.answer);
    }
  }
});

test('vanishing card sets have 6 unique starting cards and 5 completely disjoint remaining cards', () => {
  assert.equal(CARD_TRICK_SETS.length, 3);
  for (const set of CARD_TRICK_SETS) {
    const initialKeys = new Set<string>(
      Array.from(set.initial).map((c: unknown) => {
        const card = c as { rank: string; suit: string };
        return `${card.rank}-${card.suit}`;
      })
    );
    const remainingKeys = new Set<string>(
      Array.from(set.remaining).map((c: unknown) => {
        const card = c as { rank: string; suit: string };
        return `${card.rank}-${card.suit}`;
      })
    );
    assert.equal(initialKeys.size, 6);
    assert.equal(remainingKeys.size, 5);
    for (const key of remainingKeys) {
      assert.equal(initialKeys.has(key), false, `Card ${key} should have vanished`);
    }
  }
});

test('generateSwapPlan creates valid non-repeating adjacent swaps for every speed preset', () => {
  for (const key of Object.keys(CUP_DIFFICULTIES)) {
    const cfg = CUP_DIFFICULTIES[key];
    let step = 0.13;
    const rng = () => ((step += 0.29) % 1);
    const plan = Array.from(generateSwapPlan(cfg.swaps, rng)) as Array<ArrayLike<number>>;
    assert.equal(plan.length, cfg.swaps);
    let prev = '';
    for (const rawPair of plan) {
      const pair = Array.from(rawPair);
      assert.equal(pair.length, 2);
      assert.notEqual(pair[0], pair[1]);
      assert.ok(pair[0] >= 0 && pair[0] <= 2 && pair[1] >= 0 && pair[1] <= 2);
      const sig = pair.join('-');
      assert.notEqual(sig, prev, 'Consecutive swaps should differ');
      prev = sig;
    }
  }
});

test('generateSymbolChart places the exact same secret symbol on every multiple of 9', () => {
  const chart = generateSymbolChart(() => 0.42);
  const cells = Array.from(chart.cells) as Array<{
    number: number;
    isMultipleOfNine: boolean;
    glyph: string;
    name: string;
  }>;
  assert.equal(cells.length, 99);
  const multNine = cells.filter((c) => c.number % 9 === 0);
  assert.equal(multNine.length, 11);
  for (const cell of multNine) {
    assert.equal(cell.isMultipleOfNine, true);
    assert.equal(cell.glyph, chart.secretSymbol.glyph);
    assert.equal(cell.name, chart.secretSymbol.name);
  }
  const nonMultNine = cells.filter((c) => c.number % 9 !== 0);
  for (const cell of nonMultNine) {
    assert.equal(cell.isMultipleOfNine, false);
    assert.notEqual(cell.glyph, chart.secretSymbol.glyph);
  }
});

test('MORE_TRICKS contains 30 unique tricks evenly spread across 5 categories', () => {
  const list = Array.from(MORE_TRICKS) as Array<{
    id: number;
    title: string;
    category: string;
    difficulty: string;
    props: string;
    patter: string;
    summary: string;
    steps: ArrayLike<string>;
    secret: string;
  }>;
  assert.equal(list.length, 30);

  const ids = new Set(list.map((t) => t.id));
  const titles = new Set(list.map((t) => t.title));
  assert.equal(ids.size, 30);
  assert.equal(titles.size, 30);

  const counts = new Map<string, number>();
  for (const trick of list) {
    counts.set(trick.category, (counts.get(trick.category) || 0) + 1);
    assert.ok(trick.props.length > 3);
    assert.ok(trick.patter.length > 10);
    assert.ok(trick.summary.length > 15);
    assert.ok(Array.from(trick.steps).length >= 3);
    assert.ok(trick.secret.length > 20);
  }

  assert.equal(counts.get('Cards'), 6);
  assert.equal(counts.get('Coins & Everyday'), 6);
  assert.equal(counts.get('Mind Reading'), 6);
  assert.equal(counts.get('Math Magic'), 6);
  assert.equal(counts.get('Optical & Parlour'), 6);
});

test('filterTricks filters accurately by category and case-insensitive search query', () => {
  assert.equal(filterTricks(MORE_TRICKS, 'All', '').length, 30);
  assert.equal(filterTricks(MORE_TRICKS, 'Cards', '').length, 6);
  assert.equal(filterTricks(MORE_TRICKS, 'Math Magic', '1089').length, 1);
  assert.equal(filterTricks(MORE_TRICKS, 'All', 'coin').length >= 3, true);
  assert.equal(filterTricks(MORE_TRICKS, 'Cards', 'elephant').length, 0);
});

test('vault math illusions (#17 Birthday, #19 1089, #24 Calendar Cross) hold identically', () => {
  // #19: 1089 Miracle
  for (let n = 100; n <= 999; n += 1) {
    const a = Math.floor(n / 100);
    const c = n % 10;
    if (Math.abs(a - c) < 2) continue;
    const rev = Number(String(n).split('').reverse().join(''));
    const diff = Math.abs(n - rev);
    const diffStr = String(diff).padStart(3, '0');
    const revDiff = Number(diffStr.split('').reverse().join(''));
    assert.equal(diff + revDiff, 1089, `1089 failed for ${n}`);
  }

  // #17: Birthday MMDD
  for (let m = 1; m <= 12; m += 1) {
    for (const d of [1, 14, 28, 31]) {
      assert.equal(((m * 4 + 9) * 25) + d - 225, m * 100 + d);
    }
  }

  // #24: Calendar 2x2 cross diagonal difference
  for (let d = 1; d <= 20; d += 1) {
    assert.equal((d + 1) * (d + 7) - d * (d + 8), 7);
  }
});
