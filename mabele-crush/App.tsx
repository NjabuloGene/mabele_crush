import React, { useMemo, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ASSET_MAP } from './src/assets/assetMap';
import { GameBoard } from './src/components/GameBoard';
import { LEVELS } from './src/config/levels';
import { createInitialGrid } from './src/engine/gameEngine';
import { Grid, ProduceType } from './src/engine/types';

export default function App() {
  const [levelIndex, setLevelIndex] = useState(0);
  const currentLevel = LEVELS[levelIndex] ?? LEVELS[0];

  const [grid, setGrid] = useState<Grid>(() => createInitialGrid(8, 8));
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(currentLevel.movesLimit);
  const [collected, setCollected] = useState<Partial<Record<ProduceType, number>>>({});

  const startLevel = (index: number) => {
    const safeIndex = index % LEVELS.length;
    const cfg = LEVELS[safeIndex];
    setLevelIndex(safeIndex);
    setGrid(createInitialGrid(8, 8));
    setScore(0);
    setMovesLeft(cfg.movesLimit);
    setCollected({});
  };

  const handleStepResolved = (
    points: number,
    clearedCounts: Partial<Record<ProduceType, number>>
  ) => {
    setScore((prev) => prev + points);
    setCollected((prev) => {
      const updated = { ...prev };
      (Object.keys(clearedCounts) as ProduceType[]).forEach((type) => {
        updated[type] = (updated[type] ?? 0) + (clearedCounts[type] ?? 0);
      });
      return updated;
    });
  };

  const isLevelWon = useMemo(() => {
    if (score < currentLevel.targetScore) return false;
    return (Object.entries(currentLevel.collectTargets) as [ProduceType, number][]).every(
      ([type, required]) => (collected[type] ?? 0) >= required
    );
  }, [score, collected, currentLevel]);

  const isGameOver = !isLevelWon && movesLeft <= 0;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.levelBadge}>
            LEVEL {currentLevel.levelNumber} • {currentLevel.title.toUpperCase()}
          </Text>
          <Text style={styles.titleText}>MABELE CRUSH</Text>
        </View>

        {/* Score & Moves HUD */}
        <View style={styles.hudRow}>
          <View style={styles.hudCard}>
            <Text style={styles.hudLabel}>SCORE / GOAL</Text>
            <Text style={styles.hudValue}>
              {score.toLocaleString()} / {currentLevel.targetScore.toLocaleString()}
            </Text>
          </View>

          <View style={[styles.hudCard, { flex: 0.65 }]}>
            <Text style={styles.hudLabel}>MOVES</Text>
            <Text style={styles.hudValue}>{movesLeft}</Text>
          </View>

          <Pressable
            style={styles.resetButton}
            onPress={() => startLevel(levelIndex)}
          >
            <Text style={styles.resetText}>RETRY</Text>
          </Pressable>
        </View>

        {/* Harvest Collection Targets */}
        <View style={styles.targetsRow}>
          {(Object.entries(currentLevel.collectTargets) as [ProduceType, number][]).map(
            ([type, required]) => {
              const have = Math.min(required, collected[type] ?? 0);
              const done = have >= required;
              const info = ASSET_MAP[type];
              return (
                <View
                  key={type}
                  style={[
                    styles.targetPill,
                    { borderColor: done ? '#81C784' : info.fallbackColor },
                  ]}
                >
                  <View
                    style={[
                      styles.targetDot,
                      { backgroundColor: info.fallbackColor },
                    ]}
                  />
                  <Text style={styles.targetName}>{info.label}</Text>
                  <Text style={[styles.targetCount, done && styles.targetDone]}>
                    {done ? '✓' : `${have}/${required}`}
                  </Text>
                </View>
              );
            }
          )}
        </View>

        {/* Playable Match-3 Board */}
        <GameBoard
          grid={grid}
          onGridChange={setGrid}
          onStepResolved={handleStepResolved}
          onMoveUsed={() => setMovesLeft((prev) => Math.max(0, prev - 1))}
          disabled={isLevelWon || isGameOver}
        />

        {/* Victory or Out-of-Moves Banner */}
        {(isLevelWon || isGameOver) && (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>
              {isLevelWon ? 'Harvest Complete!' : 'Out of Moves!'}
            </Text>
            <Text style={styles.bannerSubtitle}>
              Score: {score.toLocaleString()}
            </Text>
            <Pressable
              style={[
                styles.bannerBtn,
                { backgroundColor: isLevelWon ? '#43A047' : '#E65100' },
              ]}
              onPress={() =>
                startLevel(isLevelWon ? levelIndex + 1 : levelIndex)
              }
            >
              <Text style={styles.bannerBtnText}>
                {isLevelWon ? 'Next Level' : 'Try Again'}
              </Text>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#261710',
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  header: {
    alignItems: 'center',
    marginBottom: 10,
  },
  levelBadge: {
    color: '#D7CCC8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  titleText: {
    color: '#FFB74D',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  hudRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    marginBottom: 8,
    gap: 8,
  },
  hudCard: {
    flex: 1,
    backgroundColor: '#3E2723',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#6D4C41',
  },
  hudLabel: {
    color: '#D7CCC8',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  hudValue: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  resetButton: {
    backgroundColor: '#E65100',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
  },
  targetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
    maxWidth: 420,
  },
  targetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3E2723',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    gap: 6,
  },
  targetDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  targetName: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  targetCount: {
    color: '#FFB74D',
    fontSize: 12,
    fontWeight: '900',
  },
  targetDone: {
    color: '#81C784',
  },
  banner: {
    marginTop: 14,
    backgroundColor: '#3E2723',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFB74D',
    width: '100%',
    maxWidth: 420,
  },
  bannerTitle: {
    color: '#FFB74D',
    fontSize: 19,
    fontWeight: '900',
  },
  bannerSubtitle: {
    color: '#FFF',
    fontSize: 13,
    marginVertical: 4,
  },
  bannerBtn: {
    marginTop: 6,
    paddingVertical: 9,
    paddingHorizontal: 22,
    borderRadius: 12,
  },
  bannerBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
});