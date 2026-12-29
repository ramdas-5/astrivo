import { describe, expect, it } from 'vitest';
import { RoomSoundTracker } from '../apps/web/src/components/voice/room-sound-tracker';

describe('RoomSoundTracker', () => {
  it('stays silent for participants who were already in the room on join', () => {
    const tracker = new RoomSoundTracker();
    tracker.start('local', ['alice', 'bob']);

    expect(tracker.connected('alice')).toBeNull();
    expect(tracker.connected('bob')).toBeNull();
  });

  it('plays an in sound when a new participant joins', () => {
    const tracker = new RoomSoundTracker();
    tracker.start('local', ['alice']);

    expect(tracker.connected('bob')).toBe('in');
  });

  it('plays an out sound when a remote participant leaves', () => {
    const tracker = new RoomSoundTracker();
    tracker.start('local', ['alice']);

    expect(tracker.disconnected('alice')).toBe('out');
  });

  it('ignores the local participant leaving so the provider can play the exit sound once', () => {
    const tracker = new RoomSoundTracker();
    tracker.start('local', ['alice']);

    expect(tracker.disconnected('local')).toBeNull();
  });

  it('does not repeat a sound for the same participant', () => {
    const tracker = new RoomSoundTracker();
    tracker.start('local', []);

    expect(tracker.connected('alice')).toBe('in');
    expect(tracker.connected('alice')).toBeNull();
    expect(tracker.disconnected('alice')).toBe('out');
    expect(tracker.disconnected('alice')).toBeNull();
  });

  it('does not emit before the session is settled', () => {
    const tracker = new RoomSoundTracker();

    expect(tracker.connected('alice')).toBeNull();
    expect(tracker.disconnected('alice')).toBeNull();
  });

  it('reset allows a fresh session', () => {
    const tracker = new RoomSoundTracker();
    tracker.start('local', ['alice']);
    tracker.reset();
    tracker.start('local', ['bob']);

    expect(tracker.connected('alice')).toBe('in');
    expect(tracker.connected('bob')).toBeNull();
  });
});