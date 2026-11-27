import {
  ALL_PRODUCE,
  Grid,
  MatchGroup,
  MoveResult,
  Position,
  PowerUpType,
  ProduceType,
  ResolutionStep,
  Tile,
} from './types';

let tileCounter = 0;

function nextTileId(): string {
  tileCounter += 1;
  return `tile_${Date.now()}_${tileCounter}`;
}

function randomProduce(): ProduceType {
  return ALL_PRODUCE[Math.floor(Math.random() * ALL_PRODUCE.length)];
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
      if (tile.powerUp === 'juice_bottle') return true;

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

  while (queue.length > 0) {
    const pos = queue.shift()!;
    const key = `${pos.row},${pos.col}`;
    const tile = grid[pos.row]?.[pos.col];
    if (!tile || tile.powerUp === 'none' || processedPowerUps.has(key)) continue;

    processedPowerUps.add(key);
    triggeredPowerUps.push(pos);

    if (tile.powerUp === 'line_horizontal') {
      for (let c = 0; c < cols; c++) {
        const targetKey = `${pos.row},${c}`;
        if (!clearSet.has(targetKey)) {
          clearSet.add(targetKey);
          queue.push({ row: pos.row, col: c });
        }
      }
    } else if (tile.powerUp === 'line_vertical') {
      for (let r = 0; r < rows; r++) {
        const targetKey = `${r},${pos.col}`;
        if (!clearSet.has(targetKey)) {
          clearSet.add(targetKey);
          queue.push({ row: r, col: pos.col });
        }
      }
    } else if (tile.powerUp === 'juice_bottle') {
      const targetType = juiceTargetType ?? randomProduce();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (grid[r][c]?.type === targetType) {
            const targetKey = `${r},${c}`;
            if (!clearSet.has(targetKey)) {
              clearSet.add(targetKey);
              queue.push({ row: r, col: c });
            }
          }
        }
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

export function resolveMove(grid: Grid, from: Position, to: Position): MoveResult {
  const rowDiff = Math.abs(from.row - to.row);
  const colDiff = Math.abs(from.col - to.col);
  if (rowDiff + colDiff !== 1) {
    return { valid: false, steps: [], finalGrid: grid, totalScore: 0 };
  }

  const tileA = grid[from.row]?.[from.col];
  const tileB = grid[to.row]?.[to.col];
  if (!tileA || !tileB) {
    return { valid: false, steps: [], finalGrid: grid, totalScore: 0 };
  }

  let currentGrid = swapTiles(grid, from, to);
  const isJuiceSwap =
    tileA.powerUp === 'juice_bottle' || tileB.powerUp === 'juice_bottle';

  let matches = findMatches(currentGrid, [from, to]);
  if (!isJuiceSwap && matches.length === 0) {
    return { valid: false, steps: [], finalGrid: grid, totalScore: 0 };
  }

  const steps: ResolutionStep[] = [];
  let totalScore = 0;
  let wave = 0;

  while (matches.length > 0 || (wave === 0 && isJuiceSwap)) {
    wave++;
    const seedPositions: Position[] = [];
    const spawns: { pos: Position; type: ProduceType; powerUp: PowerUpType }[] = [];
    let juiceTargetType: ProduceType | undefined;

    if (wave === 1 && isJuiceSwap) {
      if (tileA.powerUp === 'juice_bottle') {
        seedPositions.push(to);
        juiceTargetType = tileB.type;
      }
      if (tileB.powerUp === 'juice_bottle') {
        seedPositions.push(from);
        juiceTargetType = tileA.type;
      }
    }

    for (const group of matches) {
      seedPositions.push(...group.positions);
      if (group.spawnPowerUp !== 'none') {
        spawns.push({
          pos: group.spawnPosition,
          type: group.type,
          powerUp: group.spawnPowerUp,
        });
      }
    }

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
    });

    currentGrid = gridAfterGravity;
    matches = findMatches(currentGrid);
  }

  if (!hasValidMoves(currentGrid)) {
    currentGrid = createInitialGrid(currentGrid.length, currentGrid[0]?.length ?? 8);
  }

  return {
    valid: true,
    steps,
    finalGrid: currentGrid,
    totalScore,
  };
}