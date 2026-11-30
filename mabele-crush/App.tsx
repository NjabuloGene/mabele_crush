import React, { useMemo, useState } from 'react';
import {
  ImageBackground,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ASSET_MAP } from './src/assets/assetMap';
import { SAVANNAH_BACKGROUND } from './src/assets/uiAssets';
import { GameBoard } from './src/components/GameBoard';
import { LEVELS } from './src/config/levels';
import { createInitialGrid } from './src/engine/gameEngine';
import { Grid, ProduceType } from './src/engine/types';
import { THEME } from './src/theme/theme';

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
        {SAVANNAH_BACKGROUND ? (
          <ImageBackground
            source={SAVANNAH_BACKGROUND}
            resizeMode="cover"
            style={styles.backdrop}
          />
        ) : null}
        <View pointerEvents="none" style={styles.warmOverlay} />
        <View pointerEvents="none" style={styles.vignette} />
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <Text style={styles.levelBadge}>
              LEVEL {currentLevel.levelNumber} • {currentLevel.title.toUpperCase()}
            </Text>
            <Pressable
              style={styles.settingsButton}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Text style={styles.settingsIcon}>⚙</Text>
            </Pressable>
          </View>
          <Text style={styles.titleText}>MABELE CRUSH</Text>
        </View>

        {/* Score & Moves HUD */}
        <View style={styles.hudRow}>
          <View style={[styles.hudCard, styles.scoreCard]}>
            <Text style={styles.hudLabel}>SCORE / GOAL</Text>
            <Text style={styles.hudValue}>
              {score.toLocaleString()} / {currentLevel.targetScore.toLocaleString()}
            </Text>
          </View>

          <View style={[styles.hudCard, styles.movesCard]}>
            <Text style={styles.hudLabel}>MOVES</Text>
            <Text style={[styles.hudValue, styles.movesValue]}>{movesLeft}</Text>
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
    width: '100%',
    minHeight: '100%',
    backgroundColor: THEME.colors.savannahHorizon,
  },
  container: {
    flex: 1,
    width: '100%',
    minHeight: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: THEME.colors.savannahHorizon,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  warmOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: THEME.colors.savannahOverlay,
  },
  vignette: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 18,
    borderColor: 'rgba(82, 56, 37, 0.1)',
  },
  header: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    marginBottom: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 4,
  },
  levelBadge: {
    color: THEME.colors.textDark,
    backgroundColor: THEME.colors.textCream,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    overflow: 'hidden',
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 10,
    ...THEME.shadows.subtle,
  },
  settingsButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(82, 56, 37, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255, 248, 235, 0.3)',
  },
  settingsIcon: {
    color: THEME.colors.textCream,
    fontSize: 17,
    fontWeight: '700',
  },
  titleText: {
    color: THEME.colors.textGold,
    fontSize: 29,
    fontWeight: '900',
    letterSpacing: 0.6,
    textShadowColor: THEME.colors.textDark,
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 2,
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
    paddingVertical: THEME.spacing.hudPaddingV,
    paddingHorizontal: THEME.spacing.hudPaddingH,
    alignItems: 'center',
    borderWidth: 2,
    ...THEME.shadows.subtle,
  },
  scoreCard: {
    backgroundColor: THEME.colors.woodPlankBg,
    borderColor: THEME.colors.woodPlankBorder,
    borderTopColor: THEME.colors.woodPlankHighlight,
    borderRadius: THEME.radii.woodPlank,
  },
  movesCard: {
    flex: 0.65,
    backgroundColor: THEME.colors.clayPotBg,
    borderColor: THEME.colors.clayPotBorder,
    borderTopColor: THEME.colors.clayPotRim,
    borderRadius: THEME.radii.clayPot,
  },
  hudLabel: {
    color: THEME.colors.textCream,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  hudValue: {
    color: THEME.colors.textGold,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  movesValue: {
    color: THEME.colors.textCream,
  },
  resetButton: {
    backgroundColor: THEME.colors.woodPlankHighlight,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: {
    color: THEME.colors.textCream,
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
    backgroundColor: 'rgba(82, 56, 37, 0.84)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    gap: 5,
  },
  targetDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  targetName: {
    color: THEME.colors.textCream,
    fontSize: 11,
    fontWeight: '700',
  },
  targetCount: {
    color: THEME.colors.textGold,
    fontSize: 11,
    fontWeight: '900',
  },
  targetDone: {
    color: '#81C784',
  },
  banner: {
    marginTop: 14,
    backgroundColor: THEME.colors.woodPlankBg,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: THEME.colors.woodPlankHighlight,
    width: '100%',
    maxWidth: 420,
  },
  bannerTitle: {
    color: THEME.colors.textGold,
    fontSize: 19,
    fontWeight: '900',
  },
  bannerSubtitle: {
    color: THEME.colors.textCream,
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
    color: THEME.colors.textCream,
    fontWeight: '900',
    fontSize: 14,
  },
});