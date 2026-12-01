import {
  ALL_PRODUCE,
  Grid,
  MatchGroup,
  MoveResult,
  PopEvent,
  Position,
  PowerUpType,
  ProduceType,
  ResolutionStep,
  Tile,
} from './types';

let tileCounter = 0;
let popCounter = 0;

/** Clay Pot clears a plus shape with arms this long (radius 2 = 9 tiles). */
export const CLAY_POT_RADIUS = 2;

function nextTileId(): string {
  tileCounter += 1;
  return `tile_${Date.now()}_${tileCounter}`;
}

function randomProduce(): ProduceType {
  return ALL_PRODUCE[Math.floor(Math.random() * ALL_PRODUCE.length)];
}

function mostCommonType(grid: Grid): ProduceType {
  const counts: Partial<Record<ProduceType, number>> = {};
  let best: ProduceType = ALL_PRODUCE[0];
  let bestN = 0;
  for (const row of grid) {
    for (const tile of row) {
      if (!tile) continue;
      const n = (counts[tile.type] ?? 0) + 1;
      counts[tile.type] = n;
      if (n > bestN) {
        bestN = n;
        best = tile.type;
      }
    }
  }
  return best;
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.map((tile) => (tile ? { ...tile } : null)));
}

export function swapTiles(grid: Grid, a: Position, b: Position): Grid {
  const next = cloneGrid(grid);
  const tileA = next[a.row]?.[a.col] ?? null;
  const tileB = next[b.row]?.[b.col] ?? null;

  next[a.row][a.col] = tileB ? { ...tileB, row: a.row, col: a.col } : null;
  next[b.row][b.col] = tileA ? { ...tileA, row: b.row, col: b.col } : null;
  return next;
}

export function findMatches(grid: Grid, preferredPivot?: Position[]): MatchGroup[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const groups: MatchGroup[] = [];

  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const startTile = grid[r][c];
      if (!startTile) {
        c++;
        continue;
      }
      const run: Position[] = [{ row: r, col: c }];
      let nextC = c + 1;
      while (nextC < cols && grid[r][nextC]?.type === startTile.type) {
        run.push({ row: r, col: nextC });
        nextC++;
      }
      if (run.length >= 3) {
        groups.push(buildMatchGroup(run, startTile.type, 'horizontal', preferredPivot));
      }
      c = nextC;
    }
  }

  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const startTile = grid[r][c];
      if (!startTile) {
        r++;
        continue;
      }
      const run: Position[] = [{ row: r, col: c }];
      let nextR = r + 1;
      while (nextR < rows && grid[nextR][c]?.type === startTile.type) {
        run.push({ row: nextR, col: c });
        nextR++;
      }
      if (run.length >= 3) {
        groups.push(buildMatchGroup(run, startTile.type, 'vertical', preferredPivot));
      }
      r = nextR;
    }
  }

  return groups;
}

function buildMatchGroup(
  positions: Position[],
  type: ProduceType,
  orientation: 'horizontal' | 'vertical',
  preferredPivot?: Position[]
): MatchGroup {
  const pivot =
    preferredPivot?.find((p) =>
      positions.some((pos) => pos.row === p.row && pos.col === p.col)
    ) ?? positions[Math.floor(positions.length / 2)];

  // Salt Shaker (4-match) and Protea Flower (5-match). Clay Pot comes from
  // L/T/+ shapes and is planned in planSpawns().
  let spawnPowerUp: PowerUpType = 'none';
  if (positions.length >= 5) {
    spawnPowerUp = 'juice_bottle';
  } else if (positions.length === 4) {
    spawnPowerUp = orientation === 'horizontal' ? 'line_vertical' : 'line_horizontal';
  }

  return {
    positions,
    type,
    length: positions.length,
    orientation,
    spawnPosition: pivot,
    spawnPowerUp,
  };
}

export function hasValidMoves(grid: Grid): boolean {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = grid[r][c];
      if (!tile) continue;
      // Any power-up can be swapped or tapped to activate, so it is always a move.
      if (tile.powerUp !== 'none') return true;

      if (c + 1 < cols && grid[r][c + 1]) {
        const test = swapTiles(grid, { row: r, col: c }, { row: r, col: c + 1 });
        if (findMatches(test).length > 0) return true;
      }
      if (r + 1 < rows && grid[r + 1][c]) {
        const test = swapTiles(grid, { row: r, col: c }, { row: r + 1, col: c });
        if (findMatches(test).length > 0) return true;
      }
    }
  }
  return false;
}

export function findValidMove(
  grid: Grid
): { from: Position; to: Position } | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = grid[row][col];
      if (!tile) continue;

      const from = { row, col };
      const neighbors = [
        { row, col: col + 1 },
        { row: row + 1, col },
      ];

      for (const to of neighbors) {
        const neighbor = grid[to.row]?.[to.col];
        if (!neighbor) continue;
        if (
          tile.powerUp !== 'none' ||
          neighbor.powerUp !== 'none' ||
          findMatches(swapTiles(grid, from, to)).length > 0
        ) {
          return { from, to };
        }
      }
    }
  }
  return null;
}

export function createInitialGrid(rows = 8, cols = 8): Grid {
  let grid: Grid = [];
  let attempts = 0;

  do {
    attempts++;
    grid = [];
    for (let r = 0; r < rows; r++) {
      const row: Grid[number] = [];
      for (let c = 0; c < cols; c++) {
        let type = randomProduce();
        while (
          (c >= 2 &&
            row[c - 1]?.type === type &&
            row[c - 2]?.type === type) ||
          (r >= 2 &&
            grid[r - 1]?.[c]?.type === type &&
            grid[r - 2]?.[c]?.type === type)
        ) {
          type = randomProduce();
        }
        row.push({
          id: nextTileId(),
          type,
          row: r,
          col: c,
          powerUp: 'none' as PowerUpType,
          state: 'idle' as const,
        });
      }
      grid.push(row);
    }
  } while (!hasValidMoves(grid) && attempts < 25);

  return grid;
}

/**
 * Clay Pot shuffle: rearranges the existing tiles (ids and power-ups are kept,
 * so the UI can slide them to their new cells). Falls back to a fresh board
 * only if no playable arrangement is found.
 */
export function shuffleGrid(grid: Grid): Grid {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const tiles: Tile[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t = grid[r][c];
      if (t) tiles.push(t);
    }
  }

  for (let attempt = 0; attempt < 50; attempt++) {
    const pool = [...tiles];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const next: Grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) {
          next[r][c] = { ...pool[k++], row: r, col: c, state: 'idle' };
        }
      }
    }
    if (findMatches(next).length === 0 && hasValidMoves(next)) return next;
  }

  return createInitialGrid(rows, cols);
}

function expandPowerUpChain(
  grid: Grid,
  initialPositions: Position[],
  juiceTargetType?: ProduceType
): { clearSet: Set<string>; triggeredPowerUps: Position[] } {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const clearSet = new Set<string>(initialPositions.map((p) => `${p.row},${p.col}`));
  const triggeredPowerUps: Position[] = [];
  const processedPowerUps = new Set<string>();
  const queue: Position[] = [...initialPositions];

  const enqueue = (r: number, c: number) => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return;
    const targetKey = `${r},${c}`;
    if (!clearSet.has(targetKey)) {
      clearSet.add(targetKey);
      queue.push({ row: r, col: c });
    }
  };

  while (queue.length > 0) {
    const pos = queue.shift()!;
    const key = `${pos.row},${pos.col}`;
    const tile = grid[pos.row]?.[pos.col];
    if (!tile || tile.powerUp === 'none' || processedPowerUps.has(key)) continue;

    processedPowerUps.add(key);
    triggeredPowerUps.push(pos);

    if (tile.powerUp === 'line_horizontal') {
      for (let c = 0; c < cols; c++) enqueue(pos.row, c);
    } else if (tile.powerUp === 'line_vertical') {
      for (let r = 0; r < rows; r++) enqueue(r, pos.col);
    } else if (tile.powerUp === 'juice_bottle') {
      const targetType = juiceTargetType ?? mostCommonType(grid);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (grid[r][c]?.type === targetType) enqueue(r, c);
        }
      }
    } else if (tile.powerUp === 'clay_pot') {
      for (let d = -CLAY_POT_RADIUS; d <= CLAY_POT_RADIUS; d++) {
        enqueue(pos.row + d, pos.col);
        enqueue(pos.row, pos.col + d);
      }
    }
  }

  return { clearSet, triggeredPowerUps };
}

function applyGravityAndRefill(grid: Grid): Grid {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const next: Grid = Array.from({ length: rows }, () => Array(cols).fill(null));

  for (let c = 0; c < cols; c++) {
    let writeRow = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const tile = grid[r][c];
      if (tile) {
        next[writeRow][c] = {
          ...tile,
          row: writeRow,
          col: c,
          state: 'idle',
        };
        writeRow--;
      }
    }
    while (writeRow >= 0) {
      next[writeRow][c] = {
        id: nextTileId(),
        type: randomProduce(),
        row: writeRow,
        col: c,
        powerUp: 'none',
        state: 'idle',
      };
      writeRow--;
    }
  }

  return next;
}

// ---------------------------------------------------------------------------
// Spawn planning and pop feedback
// ---------------------------------------------------------------------------

interface Spawn {
  pos: Position;
  type: ProduceType;
  powerUp: PowerUpType;
}

/** An L/T/+ shape (horizontal + vertical group of the same type sharing a tile) makes a Clay Pot. */
function planSpawns(matches: MatchGroup[]): Spawn[] {
  const spawns: Spawn[] = [];
  const consumed = new Set<MatchGroup>();
  const horizontals = matches.filter((m) => m.orientation === 'horizontal');
  const verticals = matches.filter((m) => m.orientation === 'vertical');

  for (const h of horizontals) {
    for (const v of verticals) {
      if (h.type !== v.type || consumed.has(h) || consumed.has(v)) continue;
      // A 5+ line is a Protea Flower and keeps priority.
      if (h.length >= 5 || v.length >= 5) continue;
      const shared = h.positions.find((p) =>
        v.positions.some((q) => q.row === p.row && q.col === p.col)
      );
      if (!shared) continue;
      spawns.push({ pos: shared, type: h.type, powerUp: 'clay_pot' });
      consumed.add(h);
      consumed.add(v);
    }
  }

  for (const g of matches) {
    if (consumed.has(g) || g.spawnPowerUp === 'none') continue;
    spawns.push({ pos: g.spawnPosition, type: g.type, powerUp: g.spawnPowerUp });
  }
  return spawns;
}

function makePop(pos: Position, label: string, kind: PopEvent['kind'], wave: number): PopEvent {
  popCounter += 1;
  return { id: `pop_${popCounter}`, row: pos.row, col: pos.col, label, kind, wave };
}

function matchLabel(length: number, wave: number): string {
  if (wave >= 2) return `x${wave}`;
  if (length >= 5) return 'DELICIOUS!';
  if (length === 4) return 'JUICY!';
  return 'POP!';
}

function powerUpLabel(p: PowerUpType): string {
  switch (p) {
    case 'line_horizontal':
    case 'line_vertical':
      return 'SALT!';
    case 'juice_bottle':
      return 'PROTEA!';
    case 'clay_pot':
      return 'BOOM!';
    default:
      return '';
  }
}

// ---------------------------------------------------------------------------
// Cascade resolution (shared by swaps and tap-activation)
// ---------------------------------------------------------------------------

interface ForcedWave {
  seeds: Position[];
  juiceTarget?: ProduceType;
}

function runCascade(
  startGrid: Grid,
  initialMatches: MatchGroup[],
  forced?: ForcedWave
): { steps: ResolutionStep[]; finalGrid: Grid; totalScore: number } {
  const steps: ResolutionStep[] = [];
  let currentGrid = startGrid;
  let matches = initialMatches;
  let totalScore = 0;
  let wave = 0;

  while (matches.length > 0 || (wave === 0 && forced && forced.seeds.length > 0)) {
    wave++;
    const seedPositions: Position[] = wave === 1 && forced ? [...forced.seeds] : [];
    const juiceTargetType = wave === 1 ? forced?.juiceTarget : undefined;

    for (const group of matches) seedPositions.push(...group.positions);
    const spawns = planSpawns(matches);

    const { clearSet, triggeredPowerUps } = expandPowerUpChain(
      currentGrid,
      seedPositions,
      juiceTargetType
    );

    const gridBeforeClear = cloneGrid(currentGrid);
    const clearedCounts: Partial<Record<ProduceType, number>> = {};

    for (const key of clearSet) {
      const [r, c] = key.split(',').map(Number);
      const t = gridBeforeClear[r][c];
      if (!t) continue;
      clearedCounts[t.type] = (clearedCounts[t.type] ?? 0) + 1;
      t.state = t.powerUp !== 'none' ? 'juicing' : 'splitting';
    }

    const popEvents: PopEvent[] = [];
    for (const group of matches) {
      const center = group.positions[Math.floor(group.positions.length / 2)];
      popEvents.push(
        makePop(center, matchLabel(group.length, wave), wave >= 2 ? 'combo' : 'pop', wave)
      );
    }
    for (const pos of triggeredPowerUps) {
      const t = gridBeforeClear[pos.row][pos.col];
      if (t) popEvents.push(makePop(pos, powerUpLabel(t.powerUp), 'powerup', wave));
    }

    const gridCleared = cloneGrid(currentGrid);
    for (const key of clearSet) {
      const [r, c] = key.split(',').map(Number);
      gridCleared[r][c] = null;
    }

    for (const spawn of spawns) {
      gridCleared[spawn.pos.row][spawn.pos.col] = {
        id: nextTileId(),
        type: spawn.type,
        row: spawn.pos.row,
        col: spawn.pos.col,
        powerUp: spawn.powerUp,
        state: 'idle',
      };
    }

    const gridAfterGravity = applyGravityAndRefill(gridCleared);
    const stepScore = clearSet.size * 50 * wave;
    totalScore += stepScore;

    steps.push({
      gridBeforeClear,
      gridAfterGravity,
      scoreEarned: stepScore,
      clearedCounts,
      triggeredPowerUps,
      wave,
      popEvents,
    });

    currentGrid = gridAfterGravity;
    matches = findMatches(currentGrid);
  }

  return { steps, finalGrid: currentGrid, totalScore };
}

function finalize(c: { steps: ResolutionStep[]; finalGrid: Grid; totalScore: number }): MoveResult {
  let finalGrid = c.finalGrid;
  let shuffled = false;
  if (!hasValidMoves(finalGrid)) {
    finalGrid = shuffleGrid(finalGrid);
    shuffled = true;
  }
  return { valid: true, steps: c.steps, finalGrid, totalScore: c.totalScore, shuffled };
}

function invalid(grid: Grid): MoveResult {
  return { valid: false, steps: [], finalGrid: grid, totalScore: 0 };
}

// ---------------------------------------------------------------------------
// Public moves
// ---------------------------------------------------------------------------

/**
 * Swipe move. A swap is valid if it makes a match OR involves a power-up
 * (swapping a power-up with a neighbour activates it).
 */
export function resolveMove(grid: Grid, from: Position, to: Position): MoveResult {
  const rowDiff = Math.abs(from.row - to.row);
  const colDiff = Math.abs(from.col - to.col);
  if (rowDiff + colDiff !== 1) return invalid(grid);

  const tileA = grid[from.row]?.[from.col];
  const tileB = grid[to.row]?.[to.col];
  if (!tileA || !tileB) return invalid(grid);

  const swapped = swapTiles(grid, from, to);

  // After the swap tileA sits at `to` and tileB sits at `from`.
  const seeds: Position[] = [];
  if (tileA.powerUp !== 'none') seeds.push(to);
  if (tileB.powerUp !== 'none') seeds.push(from);

  let juiceTarget: ProduceType | undefined;
  if (tileA.powerUp === 'juice_bottle') juiceTarget = tileB.type;
  else if (tileB.powerUp === 'juice_bottle') juiceTarget = tileA.type;

  const matches = findMatches(swapped, [from, to]);
  if (matches.length === 0 && seeds.length === 0) return invalid(grid);

  return finalize(runCascade(swapped, matches, { seeds, juiceTarget }));
}

/**
 * Tap move: activates the power-up at `pos` without a swap.
 * For a Protea Flower, pass `targetType` to let the player choose the produce
 * to clear; otherwise the most common type on the board is used.
 */
export function activatePowerUp(
  grid: Grid,
  pos: Position,
  targetType?: ProduceType
): MoveResult {
  const tile = grid[pos.row]?.[pos.col];
  if (!tile || tile.powerUp === 'none') return invalid(grid);

  const juiceTarget =
    tile.powerUp === 'juice_bottle' ? targetType ?? mostCommonType(grid) : undefined;

  return finalize(runCascade(cloneGrid(grid), [], { seeds: [pos], juiceTarget }));
}