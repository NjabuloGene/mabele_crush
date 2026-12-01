import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ASSET_MAP } from '../assets/assetMap';
import { PowerUpType, Tile } from '../engine/types';
import { THEME } from '../theme/theme';

interface TileItemProps {
  tile: Tile;
  size: number;
}

type ActivePowerUp = Exclude<PowerUpType, 'none'>;

/** Display identity for each power-up: Salt Shaker, Protea Flower, Clay Pot. */
const POWER_UP_VISUAL: Record<
  ActivePowerUp,
  { icon: string; tag: string; border: string; background?: string; useSprite: boolean }
> = {
  line_horizontal: {
    icon: '🧂',
    tag: 'SALT ↔',
    border: THEME.colors.accentSalt,
    useSprite: true,
  },
  line_vertical: {
    icon: '🧂',
    tag: 'SALT ↕',
    border: THEME.colors.accentSalt,
    useSprite: true,
  },
  juice_bottle: {
    icon: '🌺',
    tag: 'PROTEA',
    border: THEME.colors.accentProtea,
    background: THEME.colors.textDark,
    useSprite: false,
  },
  clay_pot: {
    icon: '🏺',
    tag: 'POT',
    border: THEME.colors.clayPotRim,
    background: THEME.colors.clayPotBg,
    useSprite: false,
  },
};

export const TileItem: React.FC<TileItemProps> = ({ tile, size }) => {
  const spriteSet = ASSET_MAP[tile.type];
  const innerSize = size - 6;
  const isPowerUp = tile.powerUp !== 'none';
  const visual = isPowerUp ? POWER_UP_VISUAL[tile.powerUp as ActivePowerUp] : null;

  const translateX = useSharedValue(tile.col * size);
  const translateY = useSharedValue(tile.row * size);
  const splitProgress = useSharedValue(0);
  const juiceScale = useSharedValue(1);
  const entryScale = useSharedValue(0.6);
  const popScale = useSharedValue(1);
  const popOpacity = useSharedValue(1);
  const pulse = useSharedValue(1);

  useEffect(() => {
    entryScale.value = withSpring(1, { damping: 14, stiffness: 180 });
  }, []);

  useEffect(() => {
    translateX.value = withSpring(tile.col * size, {
      damping: 18,
      stiffness: 220,
    });
    translateY.value = withSpring(tile.row * size, {
      damping: 16,
      stiffness: 190,
    });
  }, [tile.row, tile.col, size]);

  useEffect(() => {
    if (tile.state === 'splitting') {
      splitProgress.value = withTiming(1, { duration: 260 });
      // Quick pop: bounce up, then shrink while fading out.
      popScale.value = withSequence(
        withTiming(1.22, { duration: 90 }),
        withTiming(0.7, { duration: 180 })
      );
      popOpacity.value = withDelay(110, withTiming(0, { duration: 170 }));
    } else if (tile.state === 'juicing') {
      juiceScale.value = withSequence(
        withTiming(1.35, { duration: 130 }),
        withTiming(0, { duration: 140 })
      );
      popOpacity.value = withDelay(150, withTiming(0, { duration: 120 }));
    } else {
      splitProgress.value = 0;
      juiceScale.value = 1;
      popScale.value = 1;
      popOpacity.value = 1;
    }
  }, [tile.state]);

  // Idle power-ups breathe so they read as special and tappable.
  useEffect(() => {
    if (isPowerUp && tile.state === 'idle') {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.07, { duration: 700 }),
          withTiming(1, { duration: 700 })
        ),
        -1,
        false
      );
    } else {
      pulse.value = withTiming(1, { duration: 120 });
    }
  }, [isPowerUp, tile.state]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: popOpacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      {
        scale:
          entryScale.value * juiceScale.value * popScale.value * pulse.value,
      },
    ],
  }));

  const leftHalfStyle = useAnimatedStyle(() => ({
    opacity: 1 - splitProgress.value * 0.9,
    transform: [
      { translateX: -splitProgress.value * (size * 0.24) },
      { translateY: splitProgress.value * (size * 0.14) },
      { rotate: `${-splitProgress.value * 24}deg` },
    ],
  }));

  const rightHalfStyle = useAnimatedStyle(() => ({
    opacity: 1 - splitProgress.value * 0.9,
    transform: [
      { translateX: splitProgress.value * (size * 0.24) },
      { translateY: splitProgress.value * (size * 0.14) },
      { rotate: `${splitProgress.value * 24}deg` },
    ],
  }));

  const splashStyle = useAnimatedStyle(() => ({
    opacity: splitProgress.value > 0 ? 1 - splitProgress.value : 0,
    transform: [{ scale: 0.5 + splitProgress.value * 0.9 }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + (pulse.value - 1) * 6,
    transform: [{ scale: 1 + (pulse.value - 1) * 2 }],
  }));

  return (
    <Animated.View
      style={[
        styles.tileContainer,
        { width: size, height: size },
        containerStyle,
      ]}
    >
      {tile.state === 'splitting' ? (
        <View style={[styles.centered, { width: innerSize, height: innerSize }]}>
          <Animated.View
            style={[
              styles.juiceSplash,
              {
                width: innerSize * 0.9,
                height: innerSize * 0.9,
                borderRadius: innerSize / 2,
                backgroundColor: spriteSet.fallbackColor,
              },
              splashStyle,
            ]}
          />
          <View style={styles.halvesRow}>
            <Animated.View style={[styles.halfWrapper, leftHalfStyle]}>
              {spriteSet.halfLeft ? (
                <Image
                  source={spriteSet.halfLeft}
                  style={{ width: innerSize * 0.48, height: innerSize * 0.85 }}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={[
                    styles.fallbackHalfLeft,
                    {
                      width: innerSize * 0.42,
                      height: innerSize * 0.78,
                      backgroundColor: spriteSet.fallbackColor,
                    },
                  ]}
                />
              )}
            </Animated.View>

            <Animated.View style={[styles.halfWrapper, rightHalfStyle]}>
              {spriteSet.halfRight ? (
                <Image
                  source={spriteSet.halfRight}
                  style={{ width: innerSize * 0.48, height: innerSize * 0.85 }}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={[
                    styles.fallbackHalfRight,
                    {
                      width: innerSize * 0.42,
                      height: innerSize * 0.78,
                      backgroundColor: spriteSet.fallbackColor,
                    },
                  ]}
                />
              )}
            </Animated.View>
          </View>
        </View>
      ) : visual ? (
        <View style={[styles.centered, { width: innerSize, height: innerSize }]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.powerUpGlow,
              {
                width: innerSize,
                height: innerSize,
                borderRadius: THEME.radii.cell + 8,
                backgroundColor: visual.border,
              },
              glowStyle,
            ]}
          />
          <View
            style={[
              styles.powerUpCard,
              {
                width: innerSize,
                height: innerSize,
                borderColor: visual.border,
                backgroundColor: visual.background ?? spriteSet.fallbackColor,
              },
            ]}
          >
            {visual.useSprite && spriteSet.juice ? (
              <>
                <Image
                  source={spriteSet.juice}
                  style={{ width: innerSize * 0.72, height: innerSize * 0.72 }}
                  resizeMode="contain"
                />
                <View style={styles.cornerBadge}>
                  <Text style={styles.cornerBadgeIcon}>{visual.icon}</Text>
                </View>
              </>
            ) : (
              <>
                <Text
                  style={[styles.powerUpIcon, { fontSize: innerSize * 0.42 }]}
                >
                  {visual.icon}
                </Text>
                <Text style={styles.powerUpTag} numberOfLines={1}>
                  {visual.tag}
                </Text>
              </>
            )}
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.wholeCard,
            {
              width: innerSize,
              height: innerSize,
              backgroundColor: spriteSet.whole
                ? 'transparent'
                : spriteSet.fallbackColor,
            },
          ]}
        >
          {spriteSet.whole ? (
            <Image
              source={spriteSet.whole}
              style={{ width: innerSize * 0.9, height: innerSize * 0.9 }}
              resizeMode="contain"
            />
          ) : (
            <Text style={styles.fallbackLabel} numberOfLines={1}>
              {spriteSet.label}
            </Text>
          )}
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  tileContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wholeCard: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 3,
    elevation: 3,
  },
  fallbackLabel: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 10,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  powerUpCard: {
    borderRadius: 16,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.card,
  },
  powerUpGlow: {
    position: 'absolute',
  },
  powerUpIcon: {
    color: '#FFF',
    fontWeight: '900',
  },
  powerUpTag: {
    color: THEME.colors.textGold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  cornerBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    backgroundColor: THEME.colors.textCream,
    borderRadius: 10,
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: THEME.colors.matBorder,
  },
  cornerBadgeIcon: {
    fontSize: 11,
  },
  halvesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  halfWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackHalfLeft: {
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    borderRightWidth: 2,
    borderColor: '#FFF59D',
  },
  fallbackHalfRight: {
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    borderLeftWidth: 2,
    borderColor: '#FFF59D',
  },
  juiceSplash: {
    position: 'absolute',
    opacity: 0.45,
  },
});