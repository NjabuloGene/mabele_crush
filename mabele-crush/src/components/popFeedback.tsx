import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { PopEvent } from '../engine/types';
import { THEME } from '../theme/theme';

interface PopFeedbackProps {
  /** Events from ResolutionStep.popEvents that should currently be on screen. */
  events: PopEvent[];
  /** Same cell size the board uses for TileItem. */
  cellSize: number;
  /** Called once an event's animation has finished so the parent can drop it. */
  onDone?: (id: string) => void;
}

const LIFETIME_MS = 900;

const COLOR_BY_KIND: Record<PopEvent['kind'], string> = {
  pop: THEME.colors.textGold,
  combo: THEME.colors.textCream,
  powerup: THEME.colors.accentProtea,
};

interface PopLabelProps {
  event: PopEvent;
  cellSize: number;
  onDone?: (id: string) => void;
}

const PopLabel: React.FC<PopLabelProps> = ({ event, cellSize, onDone }) => {
  const progress = useSharedValue(0);
  const scale = useSharedValue(0.4);

  useEffect(() => {
    progress.value = withTiming(1, { duration: LIFETIME_MS });
    scale.value = withSequence(
      withSpring(1.25, { damping: 8, stiffness: 260 }),
      withTiming(1, { duration: 140 })
    );
    const timer = setTimeout(() => onDone?.(event.id), LIFETIME_MS + 50);
    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
      cancelAnimation(scale);
    };
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4,
      transform: [
        { translateY: -p * cellSize * 0.9 },
        { scale: scale.value },
      ],
    };
  });

  // Combo multipliers grow with the cascade depth.
  const fontSize =
    event.kind === 'combo'
      ? Math.min(16 + event.wave * 3, 32)
      : event.kind === 'powerup'
      ? 18
      : 15;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.labelWrap,
        {
          width: cellSize * 2,
          left: event.col * cellSize - cellSize / 2,
          top: event.row * cellSize + cellSize * 0.2,
        },
        animatedStyle,
      ]}
    >
      <Animated.Text
        style={[
          styles.labelText,
          { color: COLOR_BY_KIND[event.kind], fontSize },
        ]}
        numberOfLines={1}
      >
        {event.label}
      </Animated.Text>
    </Animated.View>
  );
};

/**
 * Overlay that floats pop / combo / power-up labels over the board.
 * Render it as a sibling of the tiles, inside the same board container,
 * so row/col line up with the grid.
 */
export const PopFeedback: React.FC<PopFeedbackProps> = ({
  events,
  cellSize,
  onDone,
}) => {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {events.map((event) => (
        <PopLabel
          key={event.id}
          event={event}
          cellSize={cellSize}
          onDone={onDone}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  labelWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    fontWeight: '900',
    letterSpacing: 1,
    textShadowColor: THEME.colors.textDark,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
});