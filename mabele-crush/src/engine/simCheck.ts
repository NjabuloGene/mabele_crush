/**
 * Mabele Crush: headless engine simulation check.
 * Run with: npx tsx src/engine/simCheck.ts
 *
 * Pure TypeScript: no React / React Native imports.
 * tsx strips types without type-checking, so this still runs if a type
 * below differs slightly from your types.ts. Run `npx tsc --noEmit` to
 * catch mismatches.
 */

import * as engine from './gameEngine';
import type { ResolutionStep } from './types';

// ---------------------------------------------------------------------------
// ADAPTER: the only place that depends on details not given in the brief.
// If something fails to line up with your engine, fix it here.
// ---------------------------------------------------------------------------

const ROWS = 8;
const COLS = 8;
const TURNS = 50;

type Pos = { row: number; col: number };
type AnyTile = { row: number; col: number; type?: unknown; [k: string]: any };
type AnyGrid = (AnyTile | null)[][];

/** ASSUMPTION: createInitialGrid(rows, cols). Change if it takes a config/size. */
const makeGrid = (): AnyGrid => (engine as any).createInitialGrid(ROWS, COLS);

/** ASSUMPTION: swapTiles(grid, from, to) returns a new grid. */
const swap = (g: AnyGrid, a: Pos, b: Pos): AnyGrid =>
  (engine as any).swapTiles(structuredClone(g), a, b);

/** ASSUMPTION: tiles are compared by `tile.type`. */
const kind = (t: AnyTile | null): unknown => (t ? t.type : undefined);

/**
 * Uses the engine's findMatches if exported, otherwise a local fallback
 * (runs of 3+ equal `type` in a row or column). Returns matched positions.
 */
function findMatches(g: AnyGrid): Pos[][] {
  const fromEngine = (engine as any).findMatches;
  if (typeof fromEngine === 'function') return fromEngine(g);

  const groups: Pos[][] = [];
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      let e = c;
      while (e + 1 < COLS && kind(g[r][c]) !== undefined && kind(g[r][e + 1]) === kind(g[r][c])) e++;
      if (e - c + 1 >= 3) groups.push(Array.from({ length: e - c + 1 }, (_, i) => ({ row: r, col: c + i })));
      c = e + 1;
    }
  }
  for (let c = 0; c < COLS; c++) {
    let r = 0;
    while (r < ROWS) {
      let e = r;
      while (e + 1 < ROWS && kind(g[r][c]) !== undefined && kind(g[e + 1][c]) === kind(g[r][c])) e++;
      if (e - r + 1 >= 3) groups.push(Array.from({ length: e - r + 1 }, (_, i) => ({ row: r + i, col: c })));
      r = e + 1;
    }
  }
  return groups;
}

/**
 * ASSUMPTION: resolveMove returns ResolutionStep[] (or { steps: [...] }), and
 * each step exposes its matched groups as `matches` (each group is an array
 * of tiles/positions, or an object with `tiles`/`positions`).
 */
function runMove(g: AnyGrid, from: Pos, to: Pos): { steps: ResolutionStep[]; finalGrid: AnyGrid } {
  const res: any = (engine as any).resolveMove(structuredClone(g), from, to);
  const steps: ResolutionStep[] = Array.isArray(res) ? res : res.steps ?? [];
  return {
    steps,
    finalGrid: Array.isArray(res)
      ? steps[steps.length - 1]?.gridAfterGravity ?? g
      : res.finalGrid ?? steps[steps.length - 1]?.gridAfterGravity ?? g,
  };
}

function stepMatchGroups(step: any): number[] {
  const groups: any[] = step.matches ?? step.matchGroups ?? [];
  return groups.map((m) =>
    Array.isArray(m) ? m.length : m?.tiles?.length ?? m?.positions?.length ?? m?.cells?.length ?? 0,
  );
}

/** Power-ups the step reports spawning, if it exposes them. */
function stepSpawned(step: any): string[] {
  const list: any[] = step.powerUpsCreated ?? step.newPowerUps ?? step.spawned ?? [];
  return list.map((p) => String(p?.powerUp ?? p?.type ?? p?.kind ?? p));
}

// ---------------------------------------------------------------------------
// Check harness
// ---------------------------------------------------------------------------

const failures: string[] = [];
let checks = 0;

function check(cond: boolean, msg: string): void {
  checks++;
  if (!cond) failures.push(msg);
}

function validateGrid(grid: AnyGrid, label: string): void {
  check(grid.length === ROWS, `${label}: expected ${ROWS} rows, got ${grid.length}`);
  for (let r = 0; r < grid.length; r++) {
    check(grid[r].length === COLS, `${label}: row ${r} has ${grid[r].length} cols, expected ${COLS}`);
    for (let c = 0; c < grid[r].length; c++) {
      const t = grid[r][c];
      if (t === null || t === undefined) {
        check(false, `${label}: null cell at [${r}][${c}]`);
        continue;
      }
      check(t.row === r && t.col === c, `${label}: tile at [${r}][${c}] reports row=${t.row} col=${t.col}`);
    }
  }
}

function allValidSwaps(g: AnyGrid): [Pos, Pos][] {
  const out: [Pos, Pos][] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = { row: r, col: c };
      for (const b of [{ row: r, col: c + 1 }, { row: r + 1, col: c }]) {
        if (b.row >= ROWS || b.col >= COLS) continue;
        if (findMatches(swap(g, a, b)).length > 0) out.push([a, b]);
      }
    }
  }
  return out;
}

function main(): void {
  // 1. Initial board
  let grid = makeGrid();
  validateGrid(grid, 'initial grid');
  check(engine.hasValidMoves(grid as any) === true, 'initial grid: hasValidMoves should be true');
  check(findMatches(grid).length === 0, 'initial grid: should have zero pre-existing matches');

  // 2. Simulated turns
  const counts = { split3: 0, line4: 0, bottle5: 0, other: 0 };
  const spawned: Record<string, number> = {};
  let turnsPlayed = 0;
  let totalSteps = 0;

  for (let turn = 1; turn <= TURNS; turn++) {
    const swaps = allValidSwaps(grid);
    if (swaps.length === 0) {
      check(false, `turn ${turn}: no valid swap found on board (dead board)`);
      break;
    }
    const [from, to] = swaps[Math.floor(Math.random() * swaps.length)];
    const result = runMove(grid, from, to);
    const steps = result.steps;
    check(steps.length > 0, `turn ${turn}: resolveMove returned no steps for a valid swap`);

    steps.forEach((step, i) => {
      totalSteps++;
      const label = `turn ${turn} step ${i + 1}`;
      validateGrid((step as any).gridAfterGravity, `${label} gridAfterGravity`);

      for (const size of stepMatchGroups(step)) {
        if (size === 3) counts.split3++;
        else if (size === 4) counts.line4++;
        else if (size >= 5) counts.bottle5++;
        else counts.other++;
      }
      for (const p of stepSpawned(step)) spawned[p] = (spawned[p] ?? 0) + 1;
    });

    if (steps.length === 0) break;
    grid = structuredClone(result.finalGrid);
    turnsPlayed++;
  }

  // 3. Summary
  console.log('\n=== Mabele Crush simCheck ===');
  console.log(`Turns played:        ${turnsPlayed}/${TURNS}`);
  console.log(`Resolution steps:    ${totalSteps}`);
  console.log(`3-match splits:      ${counts.split3}`);
  console.log(`4-match line juice:  ${counts.line4}`);
  console.log(`5-match juice_bottle:${counts.bottle5}`);
  if (counts.other) console.log(`Unclassified groups: ${counts.other}`);
  if (Object.keys(spawned).length) console.log(`Engine-reported power-ups spawned: ${JSON.stringify(spawned)}`);
  console.log(`Assertions run:      ${checks}`);

  if (failures.length === 0) {
    console.log('\nPASS: all checks passed');
  } else {
    console.log(`\nFAIL: ${failures.length} check(s) failed`);
    failures.slice(0, 25).forEach((f) => console.log('  - ' + f));
    if (failures.length > 25) console.log(`  ...and ${failures.length - 25} more`);
    throw new Error(`${failures.length} simulation check(s) failed`);
  }
}

main();