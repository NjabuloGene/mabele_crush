/**
 * Mabele Crush: headless engine simulation check.
 * Run with: npx tsx src/engine/simCheck.ts
 *
 * Pure TypeScript: no React / React Native imports.
 */

import {
  activatePowerUp,
  createInitialGrid,
  findValidMove,
  findMatches,
  hasValidMoves,
  resolveMove,
  shuffleGrid,
  swapTiles,
} from './gameEngine';
import type { Grid, MoveResult, Position, PowerUpType, ProduceType, Tile } from './types';

// Local declaration so this file type-checks even without @types/node.
declare const process: { exitCode?: number };

const ROWS = 8;
const COLS = 8;
const TURNS = 50;

const failures: string[] = [];
let checks = 0;

function check(cond: boolean, msg: string): void {
  checks++;
  if (!cond) failures.push(msg);
}

/** No nulls, correct dimensions, and every tile's row/col matches its index. */
function validateGrid(grid: Grid, label: string): void {
  check(grid.length === ROWS, `${label}: expected ${ROWS} rows, got ${grid.length}`);
  for (let r = 0; r < grid.length; r++) {
    check(grid[r].length === COLS, `${label}: row ${r} has ${grid[r].length} cols, expected ${COLS}`);
    for (let c = 0; c < grid[r].length; c++) {
      const t = grid[r][c];
      if (t === null) {
        check(false, `${label}: null cell at [${r}][${c}]`);
        continue;
      }
      check(t.row === r && t.col === c, `${label}: tile at [${r}][${c}] reports row=${t.row} col=${t.col}`);
    }
  }
}

function allValidSwaps(g: Grid): [Position, Position][] {
  const out: [Position, Position][] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = { row: r, col: c };
      for (const b of [{ row: r, col: c + 1 }, { row: r + 1, col: c }]) {
        if (b.row >= ROWS || b.col >= COLS) continue;
        const hasPowerUp = g[a.row][a.col]!.powerUp !== 'none' || g[b.row][b.col]!.powerUp !== 'none';
        if (hasPowerUp || findMatches(swapTiles(g, a, b)).length > 0) out.push([a, b]);
      }
    }
  }
  return out;
}

/** Power-ups that exist after a step but not before it were spawned by that step. */
function spawnedPowerUps(before: Grid, after: Grid): PowerUpType[] {
  const beforeIds = new Set<string>();
  before.forEach((row) => row.forEach((t) => t && beforeIds.add(t.id)));
  const out: PowerUpType[] = [];
  after.forEach((row) =>
    row.forEach((t) => {
      if (t && t.powerUp !== 'none' && !beforeIds.has(t.id)) out.push(t.powerUp);
    }),
  );
  return out;
}

// ---------------------------------------------------------------------------
// Hand-built boards for guaranteed power-up scenarios
// ---------------------------------------------------------------------------

const FILLER: ProduceType[] = ['naartjie', 'marula', 'prickly_pear', 'avocado', 'imifino', 'mabele'];
const X: ProduceType = 'mealie';

function tile(type: ProduceType, row: number, col: number, powerUp: PowerUpType = 'none'): Tile {
  return { id: `test_${row}_${col}_${type}_${powerUp}`, type, row, col, powerUp, state: 'idle' };
}

/** Board with no matches and no 'mealie' tiles, so X can be placed precisely. */
function baseBoard(): Grid {
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => tile(FILLER[(r + 2 * c) % 6], r, c)),
  );
}

function put(g: Grid, r: number, c: number, type: ProduceType, powerUp: PowerUpType = 'none'): void {
  g[r][c] = tile(type, r, c, powerUp);
}

function firstStepSpawns(res: MoveResult): PowerUpType[] {
  const s = res.steps[0];
  return s ? spawnedPowerUps(s.gridBeforeClear, s.gridAfterGravity) : [];
}

function scenarioTests(): void {
  // 4-match in a row -> Salt Shaker (line power-up)
  let g = baseBoard();
  [0, 1, 3].forEach((c) => put(g, 4, c, X));
  put(g, 5, 2, X);
  let res = resolveMove(g, { row: 4, col: 2 }, { row: 5, col: 2 });
  check(res.valid, 'scenario 4-match: move should be valid');
  const four = firstStepSpawns(res);
  check(four.length === 1 && (four[0] === 'line_horizontal' || four[0] === 'line_vertical'),
    `scenario 4-match: expected a Salt Shaker line power-up, got [${four}]`);

  // 5-match in a row -> Protea Flower (juice_bottle)
  g = baseBoard();
  [0, 1, 3, 4].forEach((c) => put(g, 4, c, X));
  put(g, 5, 2, X);
  res = resolveMove(g, { row: 4, col: 2 }, { row: 5, col: 2 });
  check(res.valid, 'scenario 5-match: move should be valid');
  const five = firstStepSpawns(res);
  check(five.length === 1 && five[0] === 'juice_bottle', `scenario 5-match: expected juice_bottle, got [${five}]`);

  // L-shape -> Clay Pot
  g = baseBoard();
  put(g, 4, 0, X);
  put(g, 4, 1, X);
  put(g, 3, 2, X);
  put(g, 5, 2, X);
  put(g, 6, 2, X);
  res = resolveMove(g, { row: 4, col: 2 }, { row: 3, col: 2 });
  check(res.valid, 'scenario L-shape: move should be valid');
  const l = firstStepSpawns(res);
  check(l.length === 1 && l[0] === 'clay_pot', `scenario L-shape: expected clay_pot, got [${l}]`);

  // Tap-activate each power-up on a clean board
  const tapCases: [PowerUpType, number][] = [
    ['line_horizontal', COLS],
    ['line_vertical', ROWS],
    ['clay_pot', 9],
  ];
  for (const [kind, minCleared] of tapCases) {
    g = baseBoard();
    put(g, 3, 3, 'naartjie', kind);
    const r = activatePowerUp(g, { row: 3, col: 3 });
    check(r.valid && r.steps.length > 0, `tap ${kind}: should resolve`);
    const cleared = Object.values(r.steps[0]?.clearedCounts ?? {}).reduce((a, b) => a + (b ?? 0), 0);
    check(cleared >= minCleared, `tap ${kind}: cleared ${cleared}, expected at least ${minCleared}`);
    check((r.steps[0]?.popEvents ?? []).some((p) => p.kind === 'powerup'), `tap ${kind}: missing powerup pop event`);
    r.steps.forEach((s, i) => validateGrid(s.gridAfterGravity, `tap ${kind} step ${i + 1}`));
    validateGrid(r.finalGrid, `tap ${kind} finalGrid`);
  }

  // Protea tap clears every tile of the chosen type
  g = baseBoard();
  put(g, 3, 3, 'naartjie', 'juice_bottle');
  const chosen: ProduceType = 'marula';
  const expected = g.flat().filter((t) => t?.type === chosen).length;
  const pr = activatePowerUp(g, { row: 3, col: 3 }, chosen);
  check(pr.steps[0]?.clearedCounts[chosen] === expected,
    `tap protea: cleared ${pr.steps[0]?.clearedCounts[chosen]} ${chosen}, expected ${expected}`);

  // Swapping a power-up with a neighbour activates it even without a match
  g = baseBoard();
  put(g, 3, 3, 'naartjie', 'line_horizontal');
  const sw = resolveMove(g, { row: 3, col: 3 }, { row: 3, col: 4 });
  check(sw.valid, 'power-up swap without a match should be valid');
  const powerUpBoard: Grid = [[
    tile('naartjie', 0, 0, 'line_horizontal'),
    tile('marula', 0, 1),
  ]];
  const powerUpMove = findValidMove(powerUpBoard);
  check(powerUpMove !== null, 'valid move finder should find a power-up swap');
  if (powerUpMove) {
    check(
      resolveMove(powerUpBoard, powerUpMove.from, powerUpMove.to).valid,
      'valid move finder should return an accepted power-up swap'
    );
  }

  // Invalid swap is still rejected
  const none = resolveMove(baseBoard(), { row: 0, col: 0 }, { row: 0, col: 1 });
  check(!none.valid, 'plain swap with no match should be invalid');

  // Shuffle keeps tiles, leaves no matches, and leaves a playable board
  g = baseBoard();
  put(g, 2, 2, 'naartjie', 'clay_pot');
  const shuffled = shuffleGrid(g);
  validateGrid(shuffled, 'shuffled grid');
  check(findMatches(shuffled).length === 0, 'shuffled grid should have no matches');
  check(hasValidMoves(shuffled), 'shuffled grid should have valid moves');
  check(shuffled.flat().filter((t) => t?.powerUp === 'clay_pot').length === 1, 'shuffle should keep the power-up');
}

function main(): void {
  // 1. Initial board
  let grid = createInitialGrid(ROWS, COLS);
  validateGrid(grid, 'initial grid');
  check(hasValidMoves(grid) === true, 'initial grid: hasValidMoves should be true');
  check(findMatches(grid).length === 0, 'initial grid: should have zero pre-existing matches');
  const validMove = findValidMove(grid);
  check(validMove !== null, 'initial grid: valid move finder should return a move');
  if (validMove) {
    check(
      resolveMove(grid, validMove.from, validMove.to).valid,
      'initial grid: valid move finder should return an accepted match'
    );
  }

  // 2. Simulated turns
  const counts = { split3: 0, line4: 0, bottle5: 0 };
  const spawned: Record<string, number> = {};
  let popEventCount = 0;
  let shuffles = 0;
  let turnsPlayed = 0;
  let totalSteps = 0;

  for (let turn = 1; turn <= TURNS; turn++) {
    const swaps = allValidSwaps(grid);
    if (swaps.length === 0) {
      check(false, `turn ${turn}: no valid swap found on board (dead board)`);
      break;
    }
    const [from, to] = swaps[Math.floor(Math.random() * swaps.length)];
    const res = resolveMove(grid, from, to);
    check(res.valid, `turn ${turn}: resolveMove rejected a swap that makes a match`);
    check(res.steps.length > 0, `turn ${turn}: resolveMove returned no steps`);
    if (!res.valid || res.steps.length === 0) break;

    res.steps.forEach((step, i) => {
      totalSteps++;
      const label = `turn ${turn} step ${i + 1}`;
      validateGrid(step.gridAfterGravity, `${label} gridAfterGravity`);

      // gridBeforeClear is the matched board, so its groups are what this step cleared.
      for (const group of findMatches(step.gridBeforeClear)) {
        if (group.length === 3) counts.split3++;
        else if (group.length === 4) counts.line4++;
        else if (group.length >= 5) counts.bottle5++;
      }
      for (const p of spawnedPowerUps(step.gridBeforeClear, step.gridAfterGravity)) {
        spawned[p] = (spawned[p] ?? 0) + 1;
      }
      check((step.popEvents?.length ?? 0) > 0, `${label}: expected at least one pop event`);
      popEventCount += step.popEvents?.length ?? 0;
      check(step.wave === i + 1, `${label}: wave should be ${i + 1}, got ${step.wave}`);
    });

    validateGrid(res.finalGrid, `turn ${turn} finalGrid`);
    check(findMatches(res.finalGrid).length === 0, `turn ${turn}: finalGrid should have no matches`);
    check(hasValidMoves(res.finalGrid), `turn ${turn}: finalGrid should have valid moves`);
    if (res.shuffled) shuffles++;

    grid = res.finalGrid;
    turnsPlayed++;
  }

  // 3. Guaranteed power-up scenarios
  scenarioTests();

  // 4. Summary
  console.log('\n=== Mabele Crush simCheck ===');
  console.log(`Turns played:          ${turnsPlayed}/${TURNS}`);
  console.log(`Resolution steps:      ${totalSteps}`);
  console.log(`3-match splits:        ${counts.split3}`);
  console.log(`4-match line juice:    ${counts.line4}`);
  console.log(`5-match juice_bottle:  ${counts.bottle5}`);
  console.log(`Power-ups spawned:     ${JSON.stringify(spawned)}`);
  console.log(`Pop events emitted:    ${popEventCount}`);
  console.log(`Stuck-board shuffles:  ${shuffles}`);
  console.log(`Assertions run:        ${checks}`);

  if (failures.length === 0) {
    console.log('\nPASS: all checks passed');
  } else {
    console.log(`\nFAIL: ${failures.length} check(s) failed`);
    failures.slice(0, 25).forEach((f) => console.log('  - ' + f));
    if (failures.length > 25) console.log(`  ...and ${failures.length - 25} more`);
    process.exitCode = 1;
  }
}

main();