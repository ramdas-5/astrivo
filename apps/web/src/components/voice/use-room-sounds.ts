'use client';

import { useCallback, useRef, useSyncExternalStore } from 'react';
import type { RoomSoundTrigger } from './room-sound-tracker';

const ROOM_IN_URL = '/audio/room_in.wav';
const ROOM_OUT_URL = '/audio/room_out.wav';
const STORAGE_KEY = 'astrivo:room-sounds';
const VOLUME = 0.7;

const listeners = new Set<() => void>();
let cachedEnabled: boolean | null = null;

function readStoredEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function getSnapshot(): boolean {
  if (cachedEnabled === null) cachedEnabled = readStoredEnabled();
  return cachedEnabled;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setStoredEnabled(next: boolean): void {
  cachedEnabled = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
  } catch {
    // Storage can be unavailable (private mode); the in-memory toggle still works.
  }
  for (const listener of listeners) listener();
}

/**
 * Plays the short room-in / room-out cues for the local voice client.
 *
 * The audio is kept in two reusable elements so rapid join/leave events do not
 * stack or spawn new media elements. The preference is per-browser and defaults
 * to on. Playback is best-effort: an autoplay-policy rejection stays silent
 * instead of surfacing a fake failure or interrupting the voice call.
 */
export function useRoomSounds() {
  const enabled = useSyncExternalStore(subscribe, getSnapshot, () => true);
  const inAudioRef = useRef<HTMLAudioElement | null>(null);
  const outAudioRef = useRef<HTMLAudioElement | null>(null);

  const getAudio = useCallback((url: string) => {
    const existing = url === ROOM_IN_URL ? inAudioRef.current : outAudioRef.current;
    if (existing) return existing;
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = VOLUME;
    if (url === ROOM_IN_URL) inAudioRef.current = audio;
    else outAudioRef.current = audio;
    return audio;
  }, []);

  const stop = useCallback(() => {
    for (const audio of [inAudioRef.current, outAudioRef.current]) {
      if (!audio) continue;
      audio.pause();
      audio.currentTime = 0;
    }
  }, []);

  const play = useCallback(
    (trigger: RoomSoundTrigger) => {
      if (!getSnapshot()) return;
      try {
        const audio = getAudio(trigger === 'in' ? ROOM_IN_URL : ROOM_OUT_URL);
        audio.pause();
        audio.currentTime = 0;
        void audio.play().catch(() => {
          // Autoplay policies can block playback before the first user gesture.
          // Stay silent rather than interrupting the voice call.
        });
      } catch {
        // Audio playback is best-effort; voice must keep working.
      }
    },
    [getAudio],
  );

  const setEnabled = useCallback(
    (next: boolean) => {
      if (!next) stop();
      setStoredEnabled(next);
    },
    [stop],
  );

  const toggle = useCallback(() => {
    setEnabled(!getSnapshot());
  }, [setEnabled]);

  return { enabled, setEnabled, toggle, play, stop };
}