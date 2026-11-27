import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ASSET_MAP } from '../assets/assetMap';
import { Tile } from '../engine/types';

interface TileItemProps {
  tile: Tile;
  size: number;
}

export const TileItem: React.FC<TileItemProps> = ({ tile, size }) => {
  const spriteSet = ASSET_MAP[tile.type];
  const innerSize = size - 6;

  const translateX = useSharedValue(tile.col * size);
  const translateY = useSharedValue(tile.row * size);
  const splitProgress = useSharedValue(0);
  const juiceScale = useSharedValue(1);
  const entryScale = useSharedValue(0.6);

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
    } else if (tile.state === 'juicing') {
      juiceScale.value = withSequence(
        withTiming(1.35, { duration: 130 }),
        withTiming(0, { duration: 140 })
      );
    } else {
      splitProgress.value = 0;
      juiceScale.value = 1;
    }
  }, [tile.state]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: entryScale.value * juiceScale.value },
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

  const isPowerUp = tile.powerUp !== 'none';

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
      ) : isPowerUp ? (
        <View
          style={[
            styles.powerUpCard,
            {
              width: innerSize,
              height: innerSize,
              borderColor:
                tile.powerUp === 'juice_bottle' ? '#FFD54F' : '#FFFFFF',
              backgroundColor:
                tile.powerUp === 'juice_bottle'
                  ? '#2B1B17'
                  : spriteSet.fallbackColor,
            },
          ]}
        >
          {spriteSet.juice ? (
            <Image
              source={spriteSet.juice}
              style={{ width: innerSize * 0.85, height: innerSize * 0.85 }}
              resizeMode="contain"
            />
          ) : (
            <>
              <Text style={styles.powerUpIcon}>
                {tile.powerUp === 'line_horizontal'
                  ? '↔'
                  : tile.powerUp === 'line_vertical'
                  ? '↕'
                  : '🧃'}
              </Text>
              <Text style={styles.powerUpTag} numberOfLines={1}>
                {tile.powerUp === 'juice_bottle' ? 'PUNCH' : 'JUICE'}
              </Text>
            </>
          )}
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
    elevation: 5,
  },
  powerUpIcon: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
  },
  powerUpTag: {
    color: '#FFF9C4',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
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