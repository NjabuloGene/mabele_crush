import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

let popPlayer: AudioPlayer | null = null;
let slashPlayer: AudioPlayer | null = null;
let bgmPlayer: AudioPlayer | null = null;
let muted = false;
let bgmRequested = false;

function logAudioFailure(action: string, error: unknown): void {
  console.warn(`[soundManager] Unable to ${action}:`, error);
}

function getPopPlayer(): AudioPlayer | null {
  if (popPlayer) return popPlayer;
  try {
    popPlayer = createAudioPlayer(require('../../assets/audio/pop.mp3'));
    popPlayer.muted = muted;
  } catch (error) {
    logAudioFailure('load pop.mp3', error);
  }
  return popPlayer;
}

function getSlashPlayer(): AudioPlayer | null {
  if (slashPlayer) return slashPlayer;
  try {
    slashPlayer = createAudioPlayer(require('../../assets/audio/slash.mp3'));
    slashPlayer.muted = muted;
  } catch (error) {
    logAudioFailure('load slash.mp3', error);
  }
  return slashPlayer;
}

function getBgmPlayer(): AudioPlayer | null {
  if (bgmPlayer) return bgmPlayer;
  try {
    bgmPlayer = createAudioPlayer(require('../../assets/audio/bgm.mp3'));
    bgmPlayer.loop = true;
    bgmPlayer.volume = 0.35;
    bgmPlayer.muted = muted;
  } catch (error) {
    logAudioFailure('load bgm.mp3', error);
  }
  return bgmPlayer;
}

function preloadAudio(): void {
  getPopPlayer();
  getSlashPlayer();
  getBgmPlayer();
}

function playEffect(player: AudioPlayer | null, playbackRate = 1): void {
  if (!player || muted) return;
  try {
    player.setPlaybackRate(playbackRate);
    void player
      .seekTo(0)
      .then(() => player.play())
      .catch((error: unknown) => logAudioFailure('play sound effect', error));
  } catch (error) {
    logAudioFailure('play sound effect', error);
  }
}

export function startBgm(): void {
  bgmRequested = true;
  const player = getBgmPlayer();
  if (!player || muted) return;
  try {
    player.loop = true;
    player.volume = 0.35;
    if (!player.playing) player.play();
  } catch (error) {
    logAudioFailure('start background music', error);
  }
}

export function stopBgm(): void {
  bgmRequested = false;
  if (!bgmPlayer) return;
  try {
    bgmPlayer.pause();
    void bgmPlayer
      .seekTo(0)
      .catch((error: unknown) => logAudioFailure('reset background music', error));
  } catch (error) {
    logAudioFailure('stop background music', error);
  }
}

export function setMuted(nextMuted: boolean): void {
  muted = nextMuted;
  for (const player of [popPlayer, slashPlayer, bgmPlayer]) {
    if (!player) continue;
    try {
      player.muted = muted;
    } catch (error) {
      logAudioFailure('update mute state', error);
    }
  }

  if (muted) {
    try {
      bgmPlayer?.pause();
    } catch (error) {
      logAudioFailure('pause muted background music', error);
    }
  } else if (bgmRequested) {
    startBgm();
  }
}

export function playPop(wave = 1): void {
  const playbackRate = Math.min(1 + (wave - 1) * 0.08, 1.45);
  playEffect(getPopPlayer(), playbackRate);
}

export function playSlash(): void {
  playEffect(getSlashPlayer());
}

preloadAudio();
