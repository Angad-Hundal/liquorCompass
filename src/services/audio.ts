import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { SOUND_VOLUME } from '@/constants/config';

const PING_SOURCE = require('@/assets/sounds/ping.wav');
const FANFARE_SOURCE = require('@/assets/sounds/fanfare.wav');

let modeConfigured = false;
let pingPlayer: AudioPlayer | null = null;
let fanfarePlayer: AudioPlayer | null = null;

async function ensureAudioMode(): Promise<void> {
  if (modeConfigured) return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
    modeConfigured = true;
  } catch {
    // Ignore on platforms where audio mode configuration is unavailable.
  }
}

function getOrCreatePlayer(kind: 'ping' | 'fanfare'): AudioPlayer | null {
  try {
    if (kind === 'ping') {
      if (!pingPlayer) {
        pingPlayer = createAudioPlayer(PING_SOURCE);
        pingPlayer.volume = SOUND_VOLUME;
      }
      return pingPlayer;
    }
    if (!fanfarePlayer) {
      fanfarePlayer = createAudioPlayer(FANFARE_SOURCE);
      fanfarePlayer.volume = SOUND_VOLUME;
    }
    return fanfarePlayer;
  } catch {
    return null;
  }
}

async function playEffect(kind: 'ping' | 'fanfare'): Promise<void> {
  await ensureAudioMode();
  const player = getOrCreatePlayer(kind);
  if (!player) return;
  try {
    player.volume = SOUND_VOLUME;
    await player.seekTo(0);
    player.play();
  } catch {
    // Keep feedback non-blocking if playback fails.
  }
}

export function playPing(): Promise<void> {
  return playEffect('ping');
}

export function playFanfare(): Promise<void> {
  return playEffect('fanfare');
}

export function releaseAudio(): void {
  try {
    pingPlayer?.remove();
  } catch {
    // Ignore disposal errors.
  }
  try {
    fanfarePlayer?.remove();
  } catch {
    // Ignore disposal errors.
  }
  pingPlayer = null;
  fanfarePlayer = null;
}
