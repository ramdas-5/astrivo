'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Participant, Room } from 'livekit-client';
import type { MediaGrantDto } from '@astrivo/contracts';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useToast } from '@/components/ui/toast';
import { VoiceDock } from '@/components/voice/voice-dock';
import { RoomSoundTracker, type RoomSoundTrigger } from './room-sound-tracker';
import { useRoomSounds } from './use-room-sounds';

export interface ActiveVoiceRoom {
  roomId: string;
  hubId: string;
  name: string;
}

export interface VoiceParticipantInfo {
  identity: string;
  name: string;
  isLocal: boolean;
  microphone: boolean;
  camera: boolean;
  screen: boolean;
  speaking: boolean;
}

export type VoiceStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'unconfigured';

/**
 * The LiveKit SDK is ~550 KB of WebRTC code, so it is imported on demand in
 * `join` instead of shipping with every page. These match the SDK's own
 * Track.Source / Track.Kind string values.
 */
const TRACK_SOURCE = {
  microphone: 'microphone',
  camera: 'camera',
  screenShare: 'screen_share',
} as const;

export interface VoiceJoinCapabilities {
  microphone: boolean;
  camera: boolean;
  screen: boolean;
}

/**
 * Capture at up to 1080p/30 for camera and screen share. Landscape phones and
 * webcams usually expose this as an ideal constraint; smaller sensors pick the
 * closest supported mode instead of failing.
 */
const CAPTURE_RESOLUTION = { width: 1920, height: 1080, frameRate: 30 } as const;


interface VoiceApi {
  activeRoom: ActiveVoiceRoom | null;
  status: VoiceStatus;
  error: string | null;
  participants: VoiceParticipantInfo[];
  grants: MediaGrantDto['grants'] | null;
  microphone: boolean;
  camera: boolean;
  screen: boolean;
  busy: boolean;
  screenSupported: boolean;
  livekitRoom: Room | null;
  version: number;
  join: (room: ActiveVoiceRoom, capabilities: VoiceJoinCapabilities) => Promise<void>;
  leave: () => Promise<void>;
  toggleMicrophone: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  switchCamera: () => Promise<void>;
  toggleScreen: () => Promise<void>;
  clearError: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
}

const VoiceContext = createContext<VoiceApi | null>(null);

export function useVoice(): VoiceApi {
  const context = useContext(VoiceContext);
  if (!context) throw new Error('useVoice must be used inside <VoiceProvider>');
  return context;
}

function publicationEnabled(participant: Participant, source: string): boolean {
  for (const publication of participant.trackPublications.values()) {
    if (String(publication.source) === source && publication.track) {
      return !publication.isMuted;
    }
  }
  return false;
}

function describeParticipant(
  participant: Participant,
  speaking: Set<string>,
  isLocal: boolean,
): VoiceParticipantInfo {
  return {
    identity: participant.identity,
    name: participant.name || 'Astrivo member',
    isLocal,
    microphone: publicationEnabled(participant, TRACK_SOURCE.microphone),
    camera: publicationEnabled(participant, TRACK_SOURCE.camera),
    screen: publicationEnabled(participant, TRACK_SOURCE.screenShare),
    speaking: speaking.has(participant.identity),
  };
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const roomSounds = useRoomSounds();
  const playSound = roomSounds.play;
  const playRoomSound = useCallback(
    (trigger: RoomSoundTrigger) => playSound(trigger),
    [playSound],
  );
  const trackerRef = useRef<RoomSoundTracker | null>(null);
  const joinedRef = useRef(false);
  const [activeRoom, setActiveRoom] = useState<ActiveVoiceRoom | null>(null);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [grants, setGrants] = useState<MediaGrantDto['grants'] | null>(null);
  const [participants, setParticipants] = useState<VoiceParticipantInfo[]>([]);
  const [speaking, setSpeaking] = useState<Set<string>>(new Set());
  const [microphone, setMicrophone] = useState(false);
  const [camera, setCamera] = useState(false);
  const [screen, setScreen] = useState(false);
  const [busy, setBusy] = useState(false);
  // Screen capture is a desktop-only browser API. Phones and tablets do not
  // expose getDisplayMedia, so the control is labelled unavailable instead of
  // failing after a click. SSR renders false; the client reads the real value.
  const screenSupported = useSyncExternalStore(
    () => () => undefined,
    () =>
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getDisplayMedia === 'function',
    () => false,
  );
  const [livekitRoom, setLivekitRoom] = useState<Room | null>(null);
  const [version, setVersion] = useState(0);
  const roomRef = useRef<Room | null>(null);
  const audioContainerRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<ActiveVoiceRoom | null>(null);

  const bump = useCallback(() => setVersion((value) => value + 1), []);

  const syncParticipants = useCallback(() => {
    const room = roomRef.current;
    if (!room) {
      setParticipants([]);
      return;
    }
    const speakingSet = speaking;
    const list: VoiceParticipantInfo[] = [];
    if (room.localParticipant) list.push(describeParticipant(room.localParticipant, speakingSet, true));
    for (const participant of room.remoteParticipants.values()) {
      list.push(describeParticipant(participant, speakingSet, false));
    }
    setParticipants(list);
  }, [speaking]);

  const attachRemoteAudio = useCallback(() => {
    const container = audioContainerRef.current;
    const room = roomRef.current;
    if (!container || !room) return;
    container.replaceChildren();
    for (const participant of room.remoteParticipants.values()) {
      for (const publication of participant.trackPublications.values()) {
        if (publication.track && String(publication.track.kind) === 'audio') {
          const element = publication.track.attach();
          element.autoplay = true;
          container.appendChild(element);
        }
      }
    }
  }, []);

  useEffect(() => {
    syncParticipants();
  }, [version, syncParticipants]);

  useEffect(() => {
    attachRemoteAudio();
  }, [version, attachRemoteAudio]);

  const leave = useCallback(async () => {
    const room = roomRef.current;
    const current = activeRef.current;
    if (joinedRef.current) {
      playRoomSound('out');
      joinedRef.current = false;
    }
    trackerRef.current?.reset();
    roomRef.current = null;
    activeRef.current = null;
    setBusy(true);
    try {
      if (room) {
        await room.disconnect();
      }
      if (current) {
        try {
          await apiFetch('/media/disconnect', {
            method: 'POST',
            body: JSON.stringify({ roomId: current.roomId }),
          });
        } catch {
          // The LiveKit connection is already closed; the server-side record is
          // best-effort and reported by moderation if it matters.
        }
      }
    } finally {
      setActiveRoom(null);
      setGrants(null);
      setParticipants([]);
      setMicrophone(false);
      setCamera(false);
      setScreen(false);
      setStatus('idle');
      setLivekitRoom(null);
      setBusy(false);
    }
  }, [playRoomSound]);

  const join = useCallback(
    async (target: ActiveVoiceRoom, capabilities: VoiceJoinCapabilities) => {
      if (roomRef.current) {
        await leave();
      }
      setBusy(true);
      setError(null);
      setStatus('connecting');
      setActiveRoom(target);
      activeRef.current = target;
      let participationRequested = false;

      try {
        const grant = await apiFetch<MediaGrantDto>('/media/token', {
          method: 'POST',
          body: JSON.stringify({
            roomId: target.roomId,
            publishMicrophone: capabilities.microphone,
            publishCamera: capabilities.camera,
            publishScreen: capabilities.screen,
          }),
        });
        participationRequested = true;

        const { Room, RoomEvent, ScreenSharePresets } = await import('livekit-client');
        const room: Room = new Room({
          // adaptiveStream lowers the subscribed resolution to fit the tile, which
          // reduced remote cameras to 640x360 and screen shares to 960x540. Publish
          // one full-resolution layer instead of simulcast layers so every viewer
          // receives the captured sharpness instead of a smaller layer.
          adaptiveStream: false,
          dynacast: false,
          videoCaptureDefaults: { resolution: { ...CAPTURE_RESOLUTION } },
          publishDefaults: {
            simulcast: false,
            videoEncoding: { maxBitrate: 4_000_000, maxFramerate: 30, priority: 'medium' },
            screenShareEncoding: ScreenSharePresets.h1080fps30.encoding,
          },
        });
        roomRef.current = room;

        const tracker = new RoomSoundTracker();
        trackerRef.current = tracker;

        room
          .on(RoomEvent.ParticipantConnected, (participant) => {
            bump();
            const trigger = tracker.connected(participant.identity);
            if (trigger) playRoomSound(trigger);
          })
          .on(RoomEvent.ParticipantDisconnected, (participant) => {
            bump();
            const trigger = tracker.disconnected(participant.identity);
            if (trigger) playRoomSound('out');
          })
          .on(RoomEvent.TrackSubscribed, bump)
          .on(RoomEvent.TrackUnsubscribed, bump)
          .on(RoomEvent.TrackMuted, bump)
          .on(RoomEvent.TrackUnmuted, bump)
          .on(RoomEvent.LocalTrackPublished, bump)
          .on(RoomEvent.LocalTrackUnpublished, bump)
          .on(RoomEvent.ConnectionStateChanged, bump)
          .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
            setSpeaking(new Set(speakers.map((speaker) => speaker.identity)));
          })
          .on(RoomEvent.Disconnected, () => {
            if (roomRef.current === room) {
              roomRef.current = null;
              trackerRef.current?.reset();
              joinedRef.current = false;
              setLivekitRoom(null);
              setParticipants([]);
              setStatus('idle');
              setActiveRoom(null);
              activeRef.current = null;
            }
          });

        await room.connect(grant.url, grant.token);
        setLivekitRoom(room);
        setGrants(grant.grants);
        // Token grants are the ceiling, not an instruction to publish. Joining
        // never requests device permissions or starts tracks; the participant
        // turns microphone, camera and screen on explicitly from the controls.
        setMicrophone(false);
        setCamera(false);
        setScreen(false);
        setStatus('connected');
        tracker.start(room.localParticipant.identity, [...room.remoteParticipants.keys()]);
        joinedRef.current = true;
        playRoomSound('in');
        bump();
      } catch (caught) {
        roomRef.current?.disconnect();
        roomRef.current = null;
        trackerRef.current?.reset();
        joinedRef.current = false;
        setLivekitRoom(null);
        setActiveRoom(null);
        activeRef.current = null;
        setGrants(null);
        setMicrophone(false);
        setCamera(false);
        setScreen(false);
        if (participationRequested) {
          // Token issuance records participation before the WebRTC handshake;
          // close that record if the connection did not complete.
          void apiFetch('/media/disconnect', {
            method: 'POST',
            body: JSON.stringify({ roomId: target.roomId }),
          }).catch(() => undefined);
        }
        if (caught instanceof ApiError && caught.code === 'MEDIA_NOT_CONFIGURED') {
          setStatus('unconfigured');
          setError(caught.message);
        } else {
          setStatus('error');
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not join the voice room. Check your connection and try again.',
          );
        }
      } finally {
        setBusy(false);
      }
    },
    [bump, leave, playRoomSound],
  );

  const toggleMicrophone = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    setBusy(true);
    try {
      await room.localParticipant.setMicrophoneEnabled(!microphone);
      setMicrophone(!microphone);
      bump();
    } catch {
      toast.error('Could not change your microphone. Check the browser permission.');
    } finally {
      setBusy(false);
    }
  }, [bump, microphone, toast]);

  const toggleCamera = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    setBusy(true);
    try {
      await room.localParticipant.setCameraEnabled(!camera);
      setCamera(!camera);
      bump();
    } catch {
      toast.error('Could not change your camera. Check the browser permission.');
    } finally {
      setBusy(false);
    }
  }, [bump, camera, toast]);

  const switchCamera = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const publication = [...room.localParticipant.videoTrackPublications.values()].find(
      (entry) => String(entry.source) === 'camera',
    );
    const track = publication?.videoTrack;
    if (!track) return;
    setBusy(true);
    try {
      const current = track.mediaStreamTrack.getSettings() as MediaTrackSettings & {
        facingMode?: string;
      };
      const currentId = current.deviceId;
      const currentFacing = current.facingMode;
      const wantBack = currentFacing !== 'environment';
      let switched = false;

      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((device) => device.kind === 'videoinput');
        const preferred = cameras.find((device) => {
          if (device.deviceId === currentId) return false;
          const label = device.label.toLowerCase();
          return wantBack
            ? /back|rear|environment|world/.test(label)
            : /front|user|facetime/.test(label);
        });
        const next = preferred ?? cameras.find((device) => device.deviceId !== currentId);
        if (next) {
          await room.switchActiveDevice('videoinput', next.deviceId);
          switched = true;
        }
      }

      if (!switched) {
        // Some browsers hide the second camera from enumerateDevices until it is
        // requested, so fall back to flipping the facing mode constraint.
        const nextFacing = currentFacing === 'environment' ? 'user' : 'environment';
        await track.restartTrack({
          facingMode: nextFacing,
          resolution: { ...CAPTURE_RESOLUTION },
        });
        const after = track.mediaStreamTrack.getSettings() as MediaTrackSettings & {
          facingMode?: string;
        };
        switched =
          (Boolean(after.deviceId) && after.deviceId !== currentId) ||
          (Boolean(after.facingMode) && after.facingMode !== currentFacing);
      }

      bump();
      if (!switched) toast.error('No other camera was found on this device.');
    } catch {
      toast.error('Could not switch the camera. Check the browser camera permission.');
    } finally {
      setBusy(false);
    }
  }, [bump, toast]);

  const toggleScreen = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    if (!screenSupported) {
      toast.error('Screen sharing is not available on this device. Use a computer to share a screen.');
      return;
    }
    setBusy(true);
    try {
      await room.localParticipant.setScreenShareEnabled(!screen, {
        resolution: { ...CAPTURE_RESOLUTION },
        contentHint: 'detail',
      });
      setScreen(!screen);
      bump();
    } catch {
      toast.error('Screen sharing was cancelled or is not permitted on this device.');
    } finally {
      setBusy(false);
    }
  }, [bump, screen, screenSupported, toast]);

  const clearError = useCallback(() => setError(null), []);

  // Release media when the whole app unmounts (sign-out or full navigation away).
  useEffect(() => {
    return () => {
      roomRef.current?.disconnect();
    };
  }, []);

  const api = useMemo<VoiceApi>(
    () => ({
      activeRoom,
      status,
      error,
      participants,
      grants,
      microphone,
      camera,
      screen,
      busy,
      screenSupported,
      livekitRoom,
      version,
      join,
      leave,
      toggleMicrophone,
      toggleCamera,
      switchCamera,
      toggleScreen,
      clearError,
      soundEnabled: roomSounds.enabled,
      toggleSound: roomSounds.toggle,
    }),
    [
      activeRoom,
      status,
      error,
      participants,
      grants,
      microphone,
      camera,
      screen,
      busy,
      screenSupported,
      livekitRoom,
      version,
      join,
      leave,
      toggleMicrophone,
      toggleCamera,
      switchCamera,
      toggleScreen,
      clearError,
      roomSounds.enabled,
      roomSounds.toggle,
    ],
  );

  return (
    <VoiceContext.Provider value={api}>
      {children}
      <div ref={audioContainerRef} className="sr-only" aria-hidden="true" />
      <VoiceDock />
    </VoiceContext.Provider>
  );
}
