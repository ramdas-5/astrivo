export type RoomSoundTrigger = 'in' | 'out';

/**
 * Classifies LiveKit participant events into the room sounds the local client
 * should play.
 *
 * Existing members of a room are already in `remoteParticipants` when the local
 * client connects, and LiveKit may emit `ParticipantConnected` for them while
 * the join handshake completes. The tracker seeds itself with that snapshot so
 * those initial events are silent. Only genuinely new remote participants (an
 * "in" sound) and remote participants that were present and now left (an "out"
 * sound) trigger audio.
 *
 * The local participant's own departure is deliberately not classified here:
 * the voice provider plays the exit sound before calling `disconnect()` so the
 * person who left also hears it.
 */
export class RoomSoundTracker {
  private readonly known = new Set<string>();
  private localIdentity: string | null = null;
  private settled = false;

  start(localIdentity: string, existingIdentities: Iterable<string>): void {
    this.localIdentity = localIdentity;
    this.known.clear();
    for (const identity of existingIdentities) this.known.add(identity);
    this.settled = true;
  }

  reset(): void {
    this.known.clear();
    this.localIdentity = null;
    this.settled = false;
  }

  connected(identity: string): RoomSoundTrigger | null {
    if (!this.settled || identity === this.localIdentity) return null;
    if (this.known.has(identity)) return null;
    this.known.add(identity);
    return 'in';
  }

  disconnected(identity: string): RoomSoundTrigger | null {
    if (!this.settled || identity === this.localIdentity) return null;
    if (!this.known.delete(identity)) return null;
    return 'out';
  }
}