import { ProduceType } from '../engine/types';

export interface LevelConfig {
  levelNumber: number;
  title: string;
  movesLimit: number;
  targetScore: number;
  collectTargets: Partial<Record<ProduceType, number>>;
}

export const LEVELS: LevelConfig[] = [
  {
    levelNumber: 1,
    title: 'First Harvest',
    movesLimit: 22,
    targetScore: 1500,
    collectTargets: {
      naartjie: 12,
      imifino: 12,
    },
  },
  {
    levelNumber: 2,
    title: 'Golden Marula',
    movesLimit: 24,
    targetScore: 2400,
    collectTargets: {
      marula: 14,
      mealie: 14,
    },
  },
  {
    levelNumber: 3,
    title: 'Mabele Crush',
    movesLimit: 25,
    targetScore: 3200,
    collectTargets: {
      mabele: 16,
      avocado: 12,
    },
  },
  {
    levelNumber: 4,
    title: 'Prickly Punch',
    movesLimit: 26,
    targetScore: 4200,
    collectTargets: {
      prickly_pear: 16,
      naartjie: 14,
      imifino: 14,
    },
  },
  {
    levelNumber: 5,
    title: 'Grand Market Feast',
    movesLimit: 28,
    targetScore: 5500,
    collectTargets: {
      mabele: 18,
      marula: 16,
      mealie: 16,
    },
  },
];