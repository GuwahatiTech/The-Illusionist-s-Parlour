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

test('MORE_TRICKS contains 130 unique tricks evenly spread across 5 categories with 100 new Beginner tricks', () => {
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
  assert.equal(list.length, 130);

  const ids = new Set(list.map((t) => t.id));
  const titles = new Set(list.map((t) => t.title));
  assert.equal(ids.size, 130);
  assert.equal(titles.size, 130);

  const counts = new Map<string, number>();
  let beginnerCount = 0;
  for (const trick of list) {
    counts.set(trick.category, (counts.get(trick.category) || 0) + 1);
    if (trick.difficulty === 'Beginner') beginnerCount += 1;
    if (trick.id >= 31) {
      assert.equal(trick.difficulty, 'Beginner', `Trick #${trick.id} should be Beginner`);
    }
    assert.ok(trick.props.length > 3, `Props too short for #${trick.id}`);
    assert.ok(trick.patter.length > 10, `Patter too short for #${trick.id}`);
    assert.ok(trick.summary.length > 15, `Summary too short for #${trick.id}`);
    assert.ok(Array.from(trick.steps).length >= 3, `Need >=3 steps for #${trick.id}`);
    assert.ok(trick.secret.length > 20, `Secret too short for #${trick.id}`);
  }

  assert.equal(beginnerCount, 121);
  assert.equal(counts.get('Cards'), 26);
  assert.equal(counts.get('Coins & Everyday'), 26);
  assert.equal(counts.get('Mind Reading'), 26);
  assert.equal(counts.get('Math Magic'), 26);
  assert.equal(counts.get('Optical & Parlour'), 26);
});

test('filterTricks filters accurately by category, Beginner view, search query, and #number', () => {
  assert.equal(filterTricks(MORE_TRICKS, 'All', '').length, 130);
  assert.equal(filterTricks(MORE_TRICKS, 'Beginner', '').length, 121);
  assert.equal(filterTricks(MORE_TRICKS, 'Cards', '').length, 26);
  assert.equal(filterTricks(MORE_TRICKS, 'Cards', '', 'Beginner').length, 24);
  assert.equal(filterTricks(MORE_TRICKS, 'Math Magic', '1089').length, 1);
  assert.equal(filterTricks(MORE_TRICKS, 'All', '#100').length, 1);
  assert.equal(filterTricks(MORE_TRICKS, 'All', '130').length, 1);
  assert.equal(filterTricks(MORE_TRICKS, 'All', 'coin').length >= 6, true);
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

test('new easy card & math tricks (#35, #42, #45, #46, #81, #84, #88, #91, #98, #99, #100, #103, #106, #110) hold mathematically', () => {
  // #35: Automatic Four-Ace Rise
  const piles = [
    ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'],
    ['y1', 'y2', 'y3', 'y4', 'y5', 'y6'],
    ['z1', 'z2', 'z3', 'z4', 'z5', 'z6'],
    ['A1', 'A2', 'A3', 'A4', 'w1', 'w2'],
  ];
  for (let i = 0; i < 4; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      piles[i].push(piles[i].shift()!);
    }
    for (let j = 0; j < 4; j += 1) {
      if (j === i) continue;
      piles[j].unshift(piles[i].shift()!);
    }
  }
  assert.deepEqual(
    piles.map((p) => p[0]).sort(),
    ['A1', 'A2', 'A3', 'A4']
  );

  // #42: Gilbreath Color Pair
  const alternating = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? 'R' : 'B'));
  for (let k = 1; k < 20; k += 1) {
    const pileA = alternating.slice(0, k).reverse();
    const pileB = alternating.slice(k);
    const pairs = Math.min(pileA.length, pileB.length);
    for (let i = 0; i < pairs; i += 1) {
      assert.notEqual(pileA[i], pileB[i], `Gilbreath failed at k=${k}, i=${i}`);
    }
  }

  // #45: Automatic 3x3 Spell always reveals chosen card at position 5 (index 4)
  for (const rankLen of [3, 4, 5]) {
    for (const suitLen of [5, 6, 8]) {
      let deck = ['x1', 'x2', 'TARGET', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'];
      for (const letters of [rankLen, 2, suitLen]) {
        const dealt = deck.slice(0, letters).reverse();
        const rest = deck.slice(letters);
        deck = rest.concat(dealt);
      }
      assert.equal(deck[4], 'TARGET', `Spell failed for rank=${rankLen}, suit=${suitLen}`);
    }
  }

  // #46: Blindfold 10-Card Equalizer
  for (let mask = 0; mask < 1024; mask += 17) {
    const bits = Array.from({ length: 10 }, (_, i) => (mask >> i) & 1);
    if (bits.reduce((a, b) => a + b, 0) !== 4) continue;
    const top4FlippedFaceUp = bits.slice(0, 4).filter((b) => b === 0).length;
    const restFaceUp = bits.slice(4).filter((b) => b === 1).length;
    assert.equal(top4FlippedFaceUp, restFaceUp);
  }

  // #81: Shoe Size & Age (2026)
  for (const s of [6, 9, 12, 15]) {
    for (const birth of [1975, 1990, 2005, 2012]) {
      assert.equal((s * 5 + 50) * 20 + 1026 - birth, s * 100 + (2026 - birth));
    }
  }

  // #84: 3-Dice Stack hidden sum
  for (let top = 1; top <= 6; top += 1) {
    assert.equal(3 * 7 - top, 21 - top);
  }

  // #88: Binary Magic Cards (1..31)
  for (let n = 1; n <= 31; n += 1) {
    let sum = 0;
    for (let bit = 0; bit < 5; bit += 1) {
      if ((n & (1 << bit)) !== 0) sum += 1 << bit;
    }
    assert.equal(sum, n);
  }

  // #91: Always-37 Miracle
  for (let d = 1; d <= 9; d += 1) {
    assert.equal((111 * d) / (3 * d), 37);
  }

  // #98: Drop-the-Zero Mind-Read
  for (const x of [1, 7, 14, 42, 125]) {
    const res = (x * 5 + 5) * 2;
    assert.equal(Number(String(res).slice(0, -1)) - 1, x);
  }

  // #99: Classic Birthday Year Read (2026)
  for (let n = 1; n <= 9; n += 1) {
    for (const birth of [1964, 1988, 2001, 2018]) {
      assert.equal((n * 2 + 5) * 50 + 1776 - birth, n * 100 + (2026 - birth));
    }
  }

  // #100: Kaprekar 6174 (sample sweep across valid 4-digit numbers)
  for (let n = 1000; n <= 9999; n += 37) {
    const digits = String(n).split('');
    if (new Set(digits).size < 2) continue;
    let cur = n;
    let steps = 0;
    while (cur !== 6174 && steps <= 7) {
      const s = String(cur).padStart(4, '0').split('');
      const desc = Number([...s].sort((a, b) => b.localeCompare(a)).join(''));
      const asc = Number([...s].sort((a, b) => a.localeCompare(b)).join(''));
      cur = desc - asc;
      steps += 1;
    }
    assert.equal(cur, 6174, `Kaprekar failed for ${n}`);
    assert.ok(steps <= 7);
  }

  // #103: 12345679 * 9d
  for (let d = 1; d <= 9; d += 1) {
    assert.equal(12345679 * 9 * d, Number(String(d).repeat(9)));
  }

  // #106: Fast Multiply by 99
  for (let n = 10; n <= 99; n += 1) {
    assert.equal((n - 1) * 100 + (100 - n), n * 99);
  }

  // #110: Instant Multiply Near 100
  for (let a = 90; a <= 99; a += 1) {
    for (let b = 90; b <= 99; b += 1) {
      const x = 100 - a;
      const y = 100 - b;
      assert.equal((a - y) * 100 + x * y, a * b);
    }
  }
});
