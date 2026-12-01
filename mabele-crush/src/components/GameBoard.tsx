import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ImageBackground,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { WOVEN_MAT_BACKGROUND } from '../assets/uiAssets';
import { playPop, playSlash, startBgm } from '../audio/soundManager';
import {
  findMatches,
  findValidMove,
  resolveMove,
  swapTiles,
} from '../engine/gameEngine';
import {
  Grid,
  PopEvent,
  Position,
  PowerUpType,
  ProduceType,
  Tile,
} from '../engine/types';
import { THEME } from '../theme/theme';
import { PopFeedback } from './popFeedback';
import { TileItem } from './TileItem';

interface GameBoardProps {
  grid: Grid;
  onGridChange: (nextGrid: Grid) => void;
  onStepResolved: (
    points: number,
    clearedCounts: Partial<Record<ProduceType, number>>
  ) => void;
  onMoveUsed: () => void;
  disabled?: boolean;
  autoPlay?: boolean;
  stepRequestId?: number;
  debugPowerUpRequest?: {
    requestId: number;
    powerUp: Exclude<PowerUpType, 'none'>;
  } | null;
}

const BOARD_PADDING = THEME.spacing.boardPadding;
const CELL_GAP = THEME.spacing.cellGap;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const triggerHaptic = async (
  kind: 'light' | 'medium' | 'success'
): Promise<void> => {
  try {
    if (kind === 'light') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (kind === 'medium') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  } catch {
    // Ignore on simulators/devices without haptics
  }
};

export const GameBoard: React.FC<GameBoardProps> = ({
  grid,
  onGridChange,
  onStepResolved,
  onMoveUsed,
  disabled = false,
  autoPlay = false,
  stepRequestId,
  debugPowerUpRequest,
}) => {
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const rows = grid.length;
  const cols = grid[0]?.length ?? 8;
  const verticalReservedSpace = Platform.OS === 'web' ? 220 : 180;
  const availableBoardEdge = Math.min(
    viewportWidth - 24,
    viewportHeight - verticalReservedSpace,
    420
  );
  const tileSize = Math.max(
    1,
    Math.floor((availableBoardEdge - BOARD_PADDING * 2) / cols)
  );
  const boardWidth = tileSize * cols + BOARD_PADDING * 2;
  const boardHeight = tileSize * rows + BOARD_PADDING * 2;

  const [isAnimating, setIsAnimating] = useState(false);
  const [popEvents, setPopEvents] = useState<PopEvent[]>([]);
  const animationLockRef = useRef(false);
  const swipeOriginRef = useRef<Position | null>(null);
  const swipeHandledRef = useRef(false);
  const lastStepRequestRef = useRef(stepRequestId ?? 0);
  const lastPowerUpRequestRef = useRef(0);

  const handleSwapAttempt = useCallback(async (from: Position, to: Position) => {
    if (animationLockRef.current || disabled) return;
    if (to.row < 0 || to.row >= rows || to.col < 0 || to.col >= cols) return;

    animationLockRef.current = true;
    setIsAnimating(true);

    const result = resolveMove(grid, from, to);

    if (!result.valid) {
      triggerHaptic('light');
      const previewSwapped = swapTiles(grid, from, to);
      onGridChange(previewSwapped);
      await sleep(170);
      onGridChange(grid);
      await sleep(160);
      animationLockRef.current = false;
      setIsAnimating(false);
      return;
    }

    onMoveUsed();

    for (const step of result.steps) {
      if (step.triggeredPowerUps.length > 0) {
        triggerHaptic('success');
      } else {
        triggerHaptic('medium');
      }

      if (step.popEvents.length > 0) {
        setPopEvents((current) => [...current, ...step.popEvents]);
      }
      if (step.popEvents.some((event) => event.kind === 'pop' || event.kind === 'combo')) {
        playPop(step.wave);
      }
      if (
        step.wave >= 2 ||
        step.triggeredPowerUps.length > 0 ||
        findMatches(step.gridBeforeClear).some((match) => match.length >= 4)
      ) {
        playSlash();
      }
      onGridChange(step.gridBeforeClear);
      await sleep(270);

      onGridChange(step.gridAfterGravity);
      onStepResolved(step.scoreEarned, step.clearedCounts);
      await sleep(240);
    }

    onGridChange(result.finalGrid);
    animationLockRef.current = false;
    setIsAnimating(false);
  }, [
    cols,
    disabled,
    grid,
    onGridChange,
    onMoveUsed,
    onStepResolved,
    rows,
  ]);

  useEffect(() => {
    if (!autoPlay || disabled || isAnimating) return;
    const timeout = setTimeout(() => {
      const move = findValidMove(grid);
      if (move) void handleSwapAttempt(move.from, move.to);
    }, 750);
    return () => clearTimeout(timeout);
  }, [autoPlay, disabled, grid, handleSwapAttempt, isAnimating]);

  useEffect(() => {
    if (
      stepRequestId === undefined ||
      stepRequestId <= lastStepRequestRef.current ||
      disabled ||
      isAnimating
    ) {
      return;
    }

    lastStepRequestRef.current = stepRequestId;
    const move = findValidMove(grid);
    if (move) void handleSwapAttempt(move.from, move.to);
  }, [disabled, grid, handleSwapAttempt, isAnimating, stepRequestId]);

  useEffect(() => {
    if (
      !debugPowerUpRequest ||
      debugPowerUpRequest.requestId <= lastPowerUpRequestRef.current ||
      disabled ||
      isAnimating
    ) {
      return;
    }

    const availableCells: Position[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (grid[row]?.[col]) availableCells.push({ row, col });
      }
    }

    lastPowerUpRequestRef.current = debugPowerUpRequest.requestId;
    if (availableCells.length === 0) return;

    const target = availableCells[Math.floor(Math.random() * availableCells.length)];
    onGridChange(
      grid.map((row, rowIndex) =>
        row.map((tile, colIndex) =>
          tile && rowIndex === target.row && colIndex === target.col
            ? { ...tile, powerUp: debugPowerUpRequest.powerUp }
            : tile
        )
      )
    );
  }, [debugPowerUpRequest, disabled, grid, isAnimating, onGridChange, rows, cols]);

  const onTouchBegin = (x: number, y: number) => {
    if (animationLockRef.current || disabled) return;
    const col = Math.floor((x - BOARD_PADDING) / tileSize);
    const row = Math.floor((y - BOARD_PADDING) / tileSize);

    if (row >= 0 && row < rows && col >= 0 && col < cols) {
      startBgm();
      swipeOriginRef.current = { row, col };
      swipeHandledRef.current = false;
    } else {
      swipeOriginRef.current = null;
    }
  };

  const onTouchDrag = (translationX: number, translationY: number) => {
    if (
      !swipeOriginRef.current ||
      swipeHandledRef.current ||
      animationLockRef.current ||
      disabled
    ) {
      return;
    }

    const threshold = tileSize * 0.35;
    if (
      Math.abs(translationX) < threshold &&
      Math.abs(translationY) < threshold
    ) {
      return;
    }

    swipeHandledRef.current = true;
    const origin = swipeOriginRef.current;
    const target: Position = { ...origin };

    if (Math.abs(translationX) > Math.abs(translationY)) {
      target.col += translationX > 0 ? 1 : -1;
    } else {
      target.row += translationY > 0 ? 1 : -1;
    }

    handleSwapAttempt(origin, target);
  };

  const panGesture = Gesture.Pan()
    .onBegin((e) => {
      runOnJS(onTouchBegin)(e.x, e.y);
    })
    .onUpdate((e) => {
      runOnJS(onTouchDrag)(e.translationX, e.translationY);
    });

  const flatTiles = useMemo(() => {
    const list: Tile[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tile = grid[r][c];
        if (tile) list.push(tile);
      }
    }
    return list.sort((a, b) => a.id.localeCompare(b.id));
  }, [grid, rows, cols]);

  return (
    <GestureDetector gesture={panGesture}>
      <View
        style={[
          styles.boardFrame,
          { width: boardWidth, height: boardHeight, padding: BOARD_PADDING },
        ]}
      >
        {WOVEN_MAT_BACKGROUND ? (
          <ImageBackground
            source={WOVEN_MAT_BACKGROUND}
            resizeMode="cover"
            imageStyle={styles.matImage}
            style={[
              styles.matBackground,
              { width: boardWidth, height: boardHeight },
            ]}
          />
        ) : null}
        <View
          pointerEvents="none"
          style={[
            styles.weaveStripeTop,
            { width: boardWidth - 12 },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.weaveStripeBottom,
            { width: boardWidth - 12 },
          ]}
        />
        <View style={styles.cellBackgroundLayer}>
          {Array.from({ length: rows }).map((_, r) => (
            <View key={`row_${r}`} style={styles.cellRow}>
              {Array.from({ length: cols }).map((__, c) => (
                <View
                  key={`cell_${r}_${c}`}
                  style={[
                    styles.cellSlot,
                    grid[r]?.[c] === undefined
                      ? styles.cellCutout
                      : grid[r][c] !== null && styles.cellSlotActive,
                    {
                      width: tileSize - CELL_GAP,
                      height: tileSize - CELL_GAP,
                      margin: CELL_GAP / 2,
                    },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>

        <View style={{ width: tileSize * cols, height: tileSize * rows }}>
          {flatTiles.map((tile) => (
            <TileItem key={tile.id} tile={tile} size={tileSize} />
          ))}
          <PopFeedback
            events={popEvents}
            cellSize={tileSize}
            onDone={(id) =>
              setPopEvents((current) => current.filter((event) => event.id !== id))
            }
          />
        </View>
      </View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  boardFrame: {
    backgroundColor: THEME.colors.matBase,
    borderRadius: THEME.radii.matFrame,
    borderWidth: 5,
    borderColor: THEME.colors.barkBorder,
    ...THEME.shadows.carved,
  },
  matBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: THEME.radii.matFrame - 3,
    overflow: 'hidden',
  },
  matImage: {
    opacity: 0.78,
  },
  weaveStripeTop: {
    position: 'absolute',
    top: 4,
    left: 6,
    height: 2,
    backgroundColor: THEME.colors.matWeaveDark,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.matInnerShadow,
    opacity: 0.32,
  },
  weaveStripeBottom: {
    position: 'absolute',
    bottom: 4,
    left: 6,
    height: 2,
    backgroundColor: THEME.colors.matWeaveDark,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.matInnerShadow,
    opacity: 0.32,
  },
  cellBackgroundLayer: {
    position: 'absolute',
    top: BOARD_PADDING,
    left: BOARD_PADDING,
  },
  cellRow: {
    flexDirection: 'row',
  },
  cellSlot: {
    backgroundColor: THEME.colors.cellFill,
    borderColor: THEME.colors.cellBorder,
    borderWidth: 1.5,
    borderRadius: THEME.radii.cell,
  },
  cellSlotActive: {
    backgroundColor: THEME.colors.cellFillActive,
  },
  cellCutout: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
});