import type { RoomSoundTrigger } from './room-sound-tracker';

const ROOM_IN_URL = '/audio/room_in.wav';
const ROOM_OUT_URL = '/audio/room_out.wav';
const VOLUME = 0.7;

const audioElements = new Map<RoomSoundTrigger, HTMLAudioElement>();

function getAudio(trigger: RoomSoundTrigger): HTMLAudioElement {
  const existing = audioElements.get(trigger);
  if (existing) return existing;
  const audio = new Audio(trigger === 'in' ? ROOM_IN_URL : ROOM_OUT_URL);
  audio.preload = 'auto';
  audio.volume = VOLUME;
  audioElements.set(trigger, audio);
  return audio;
}

/**
 * Plays the mandatory room-in / room-out cue for the local voice client.
 *
 * This is a built-in, always-on behaviour: there is no pause or mute control.
 * Two reusable audio elements keep rapid join/leave events from stacking or
 * spawning new media. Playback is best-effort: an autoplay-policy rejection
 * stays silent instead of surfacing a fake failure or interrupting the call.
 */
export function playRoomSound(trigger: RoomSoundTrigger): void {
  try {
    const audio = getAudio(trigger);
    audio.pause();
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // Autoplay policies can block playback before the first user gesture.
      // Stay silent rather than interrupting the voice call.
    });
  } catch {
    // Audio playback is best-effort; voice must keep working.
  }
}