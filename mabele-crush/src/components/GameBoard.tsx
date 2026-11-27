import * as Haptics from 'expo-haptics';
import React, { useMemo, useRef, useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { resolveMove, swapTiles } from '../engine/gameEngine';
import { Grid, Position, ProduceType, Tile } from '../engine/types';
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
}

const BOARD_PADDING = 8;
const MAX_BOARD_WIDTH = Math.min(Dimensions.get('window').width - 24, 420);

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
}) => {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 8;
  const tileSize = Math.floor((MAX_BOARD_WIDTH - BOARD_PADDING * 2) / cols);
  const boardWidth = tileSize * cols + BOARD_PADDING * 2;
  const boardHeight = tileSize * rows + BOARD_PADDING * 2;

  const [isAnimating, setIsAnimating] = useState(false);
  const swipeOriginRef = useRef<Position | null>(null);
  const swipeHandledRef = useRef(false);

  const handleSwapAttempt = async (from: Position, to: Position) => {
    if (isAnimating || disabled) return;
    if (to.row < 0 || to.row >= rows || to.col < 0 || to.col >= cols) return;

    setIsAnimating(true);

    const result = resolveMove(grid, from, to);

    if (!result.valid) {
      triggerHaptic('light');
      const previewSwapped = swapTiles(grid, from, to);
      onGridChange(previewSwapped);
      await sleep(170);
      onGridChange(grid);
      await sleep(160);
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

      onGridChange(step.gridBeforeClear);
      await sleep(270);

      onGridChange(step.gridAfterGravity);
      onStepResolved(step.scoreEarned, step.clearedCounts);
      await sleep(240);
    }

    onGridChange(result.finalGrid);
    setIsAnimating(false);
  };

  const onTouchBegin = (x: number, y: number) => {
    if (isAnimating || disabled) return;
    const col = Math.floor((x - BOARD_PADDING) / tileSize);
    const row = Math.floor((y - BOARD_PADDING) / tileSize);

    if (row >= 0 && row < rows && col >= 0 && col < cols) {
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
      isAnimating ||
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
        <View style={styles.cellBackgroundLayer}>
          {Array.from({ length: rows }).map((_, r) => (
            <View key={`row_${r}`} style={styles.cellRow}>
              {Array.from({ length: cols }).map((__, c) => (
                <View
                  key={`cell_${r}_${c}`}
                  style={[
                    styles.cellSlot,
                    {
                      width: tileSize - 2,
                      height: tileSize - 2,
                      margin: 1,
                      backgroundColor:
                        (r + c) % 2 === 0
                          ? 'rgba(255, 248, 231, 0.14)'
                          : 'rgba(255, 248, 231, 0.07)',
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
        </View>
      </View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  boardFrame: {
    backgroundColor: '#4E342E',
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#8D6E63',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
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
    borderRadius: 10,
  },
});