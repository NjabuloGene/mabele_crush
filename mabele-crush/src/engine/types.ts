export type ProduceType =
  | 'naartjie'
  | 'marula'
  | 'prickly_pear'
  | 'avocado'
  | 'imifino'
  | 'mabele'
  | 'mealie';

export const ALL_PRODUCE: ProduceType[] = [
  'naartjie',
  'marula',
  'prickly_pear',
  'avocado',
  'imifino',
  'mabele',
  'mealie',
];

export type PowerUpType =
  | 'none'
  | 'line_horizontal'
  | 'line_vertical'
  | 'juice_bottle'
  | 'clay_pot';

export type TileState = 'idle' | 'splitting' | 'juicing';

export interface Position {
  row: number;
  col: number;
}

export type PopEventKind = 'pop' | 'combo' | 'powerup';

export interface PopEvent {
  id: string;
  row: number;
  col: number;
  label: string;
  kind: PopEventKind;
  wave: number;
}

export interface Tile {
  id: string;
  type: ProduceType;
  row: number;
  col: number;
  powerUp: PowerUpType;
  state: TileState;
}

export type Grid = (Tile | null)[][];

export interface MatchGroup {
  positions: Position[];
  type: ProduceType;
  length: number;
  orientation: 'horizontal' | 'vertical' | 'cross';
  spawnPosition: Position;
  spawnPowerUp: PowerUpType;
}

export interface ResolutionStep {
  gridBeforeClear: Grid;
  gridAfterGravity: Grid;
  scoreEarned: number;
  clearedCounts: Partial<Record<ProduceType, number>>;
  triggeredPowerUps: Position[];
  wave: number;
  popEvents: PopEvent[];
}

export interface MoveResult {
  valid: boolean;
  steps: ResolutionStep[];
  finalGrid: Grid;
  totalScore: number;
  shuffled?: boolean;
}