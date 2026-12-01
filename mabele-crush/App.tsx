import React, { useEffect, useMemo, useState } from 'react';
import {
  ImageBackground,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { setMuted as setAudioMuted, stopBgm } from './src/audio/soundManager';
import { ASSET_MAP } from './src/assets/assetMap';
import { GameBoard } from './src/components/GameBoard';
import { LEVELS } from './src/config/levels';
import { createInitialGrid } from './src/engine/gameEngine';
import { Grid, PowerUpType, ProduceType } from './src/engine/types';
import { THEME } from './src/theme/theme';

type TestPowerUpType = Exclude<PowerUpType, 'none'>;

const TEST_POWER_UPS: TestPowerUpType[] = [
  'line_horizontal',
  'juice_bottle',
  'clay_pot',
];

export default function App() {
  const [levelIndex, setLevelIndex] = useState(0);
  const currentLevel = LEVELS[levelIndex] ?? LEVELS[0];

  const [grid, setGrid] = useState<Grid>(() => createInitialGrid(8, 8));
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(currentLevel.movesLimit);
  const [collected, setCollected] = useState<Partial<Record<ProduceType, number>>>({});
  const [isMuted, setIsMuted] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [stepRequestId, setStepRequestId] = useState(0);
  const [debugPowerUpRequest, setDebugPowerUpRequest] = useState<{
    requestId: number;
    powerUp: TestPowerUpType;
  } | null>(null);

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
  const isBoardDisabled = isLevelWon || isGameOver;

  useEffect(() => () => stopBgm(), []);

  const toggleAudio = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    setAudioMuted(nextMuted);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ImageBackground
        source={require('./assets/ui/savannah.jpg')}
        resizeMode="cover"
        style={styles.backdrop}
      />
      <SafeAreaView style={styles.container}>
        <View pointerEvents="none" style={styles.warmOverlay} />
        <View pointerEvents="none" style={styles.vignette} />
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <Text style={styles.levelBadge}>
              LEVEL {currentLevel.levelNumber} • {currentLevel.title.toUpperCase()}
            </Text>
            <View style={styles.headerActions}>
              <Pressable
                style={styles.settingsButton}
                accessibilityRole="button"
                accessibilityLabel="Settings"
              >
                <Text style={styles.settingsIcon}>⚙</Text>
              </Pressable>
              <Pressable
                style={[styles.settingsButton, isMuted && styles.audioMutedButton]}
                accessibilityRole="button"
                accessibilityLabel={isMuted ? 'Unmute audio' : 'Mute audio'}
                accessibilityState={{ selected: !isMuted }}
                onPress={toggleAudio}
              >
                <Text style={styles.settingsIcon}>{isMuted ? '🔇' : '🔊'}</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.titleCrest}>
            <Text style={styles.titleText}>MABELE CRUSH</Text>
          </View>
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
                  <View
                    style={[
                      styles.targetCountBadge,
                      done && styles.targetCountBadgeDone,
                    ]}
                  >
                    <Text style={[styles.targetCount, done && styles.targetDone]}>
                      {done ? '✓' : `${have}/${required}`}
                    </Text>
                  </View>
                </View>
              );
            }
          )}
        </View>

        {Platform.OS === 'web' && (
          <View style={styles.devToolbar}>
            <Pressable
              style={[
                styles.devButton,
                autoPlay && styles.devButtonActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Auto play ${autoPlay ? 'on' : 'off'}`}
              accessibilityState={{ selected: autoPlay }}
              onPress={() => setAutoPlay((active) => !active)}
            >
              <Text style={styles.devButtonText}>AUTO PLAY</Text>
            </Pressable>
            <Pressable
              style={[
                styles.devButton,
                isBoardDisabled && styles.devButtonDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Step one valid move"
              disabled={isBoardDisabled}
              onPress={() => setStepRequestId((requestId) => requestId + 1)}
            >
              <Text style={styles.devButtonText}>STEP</Text>
            </Pressable>
            <Pressable
              style={[
                styles.devButton,
                isBoardDisabled && styles.devButtonDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Spawn a test power-up"
              disabled={isBoardDisabled}
              onPress={() =>
                setDebugPowerUpRequest((previous) => {
                  const requestId = (previous?.requestId ?? 0) + 1;
                  return {
                    requestId,
                    powerUp:
                      TEST_POWER_UPS[(requestId - 1) % TEST_POWER_UPS.length],
                  };
                })
              }
            >
              <Text style={styles.devButtonText}>SPAWN POWERUP</Text>
            </Pressable>
            <Pressable
              style={styles.devButton}
              accessibilityRole="button"
              accessibilityLabel="Add ten moves"
              onPress={() => setMovesLeft((moves) => moves + 10)}
            >
              <Text style={styles.devButtonText}>+10 MOVES</Text>
            </Pressable>
          </View>
        )}

        {/* Playable Match-3 Board */}
        <GameBoard
          grid={grid}
          onGridChange={setGrid}
          onStepResolved={handleStepResolved}
          onMoveUsed={() => setMovesLeft((prev) => Math.max(0, prev - 1))}
          disabled={isBoardDisabled}
          autoPlay={Platform.OS === 'web' && autoPlay}
          stepRequestId={Platform.OS === 'web' ? stepRequestId : undefined}
          debugPowerUpRequest={
            Platform.OS === 'web' ? debugPowerUpRequest : null
          }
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
  container: {
    flex: 1,
    width: '100%',
    minHeight: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 245, 224, 0.22)',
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  audioMutedButton: {
    backgroundColor: THEME.colors.clayPotBg,
    borderColor: THEME.colors.clayPotRim,
  },
  titleCrest: {
    marginTop: 3,
    paddingVertical: 3,
    paddingHorizontal: 16,
    backgroundColor: THEME.colors.woodPlankBg,
    borderWidth: 2,
    borderColor: THEME.colors.woodPlankBorder,
    borderTopColor: THEME.colors.woodInnerHighlight,
    borderBottomWidth: 5,
    borderBottomColor: THEME.colors.barkBorder,
    borderRadius: THEME.radii.woodPlank,
    ...THEME.shadows.carved,
  },
  titleText: {
    color: THEME.colors.textGold,
    fontSize: 29,
    fontWeight: '900',
    letterSpacing: 0.6,
    textShadowColor: THEME.colors.textDark,
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 5,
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
    borderWidth: 3,
    borderTopColor: THEME.colors.woodInnerHighlight,
    borderBottomWidth: 5,
    borderBottomColor: THEME.colors.barkBorder,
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
    borderWidth: 3,
    borderColor: THEME.colors.woodPlankBorder,
    borderTopColor: THEME.colors.woodInnerHighlight,
    borderBottomWidth: 5,
    borderBottomColor: THEME.colors.barkBorder,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.subtle,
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
  devToolbar: {
    flexDirection: 'row',
    gap: 5,
    width: '100%',
    maxWidth: 420,
    marginBottom: 8,
  },
  devButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.woodPlankBg,
    borderWidth: 1,
    borderColor: THEME.colors.woodPlankHighlight,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  devButtonActive: {
    backgroundColor: THEME.colors.accentProtea,
  },
  devButtonDisabled: {
    opacity: 0.45,
  },
  devButtonText: {
    color: THEME.colors.textCream,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  targetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(82, 56, 37, 0.84)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 2.5,
    borderBottomWidth: 3,
    borderBottomColor: THEME.colors.barkBorder,
    gap: 5,
    ...THEME.shadows.subtle,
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
  targetCountBadge: {
    minWidth: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 7,
    backgroundColor: 'rgba(255, 227, 159, 0.16)',
  },
  targetCountBadgeDone: {
    backgroundColor: THEME.colors.accentGreen,
    borderWidth: 1,
    borderColor: THEME.colors.textCream,
  },
  targetCount: {
    color: THEME.colors.textGold,
    fontSize: 11,
    fontWeight: '900',
  },
  targetDone: {
    color: THEME.colors.textCream,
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