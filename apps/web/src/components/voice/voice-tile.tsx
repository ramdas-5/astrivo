'use client';

import { useEffect, useRef, useState } from 'react';
import { Maximize, Mic, MicOff, Minimize, MonitorUp, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { Room, Track } from 'livekit-client';
import { useVoice, type VoiceParticipantInfo } from '@/components/voice/voice-provider';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function findTrack(room: Room | null, identity: string, source: string): Track | null {
  if (!room) return null;
  const participant =
    identity === room.localParticipant.identity
      ? room.localParticipant
      : room.remoteParticipants.get(identity);
  if (!participant) return null;
  for (const publication of participant.trackPublications.values()) {
    if (String(publication.source) === source && publication.track) return publication.track;
  }
  return null;
}

export function ParticipantTile({ participant }: { participant: VoiceParticipantInfo }) {
  const voice = useVoice();
  const cameraTrack = participant.camera
    ? findTrack(voice.livekitRoom, participant.identity, 'camera')
    : null;
  // Mirror only the front camera; a switched rear camera must look normal to you.
  const facing = cameraTrack
    ? (cameraTrack.mediaStreamTrack.getSettings() as MediaTrackSettings & { facingMode?: string })
        .facingMode
    : undefined;
  const mirrored = participant.isLocal && facing !== 'environment';

  return (
    <li
      className={cn(
        'relative flex aspect-video min-h-44 flex-col justify-end overflow-hidden rounded-md border transition-[border-color,box-shadow] duration-200',
        cameraTrack ? 'bg-media' : 'bg-canvas',
        participant.speaking ? 'border-focus ring-2 ring-focus' : 'border-line/35',
      )}
    >
      {cameraTrack ? (
        <TrackVideo
          track={cameraTrack}
          muted={participant.isLocal}
          mirrored={mirrored}
          fit="cover"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center">
          <Avatar name={participant.name} size="xl" />
        </span>
      )}

      <div className="absolute inset-x-2 bottom-2 z-10 flex items-center justify-between gap-2 rounded-sm border border-line/30 bg-surface px-2 py-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-caption font-medium">
            {participant.name}
            {participant.isLocal ? ' (you)' : ''}
          </span>
          {participant.screen ? (
            <span className="flex items-center gap-1 text-caption text-accent">
              <MonitorUp className="size-3" aria-hidden="true" /> sharing
            </span>
          ) : null}
        </span>
        {participant.microphone ? (
          <Mic className="size-3.5 shrink-0 text-success" aria-label="Microphone on" />
        ) : (
          <MicOff className="size-3.5 shrink-0 text-muted" aria-label="Microphone off" />
        )}
      </div>
    </li>
  );
}

/**
 * A clickable card that announces a live screen share. The shared screen is
 * never rendered inside the participant grid; opening it is an explicit click.
 */
export function ScreenShareCard({
  participant,
  onOpen,
}: {
  participant: VoiceParticipantInfo;
  onOpen: () => void;
}) {
  const label = `${participant.name}${participant.isLocal ? ' (you)' : ''}`;
  return (
    <li className="relative aspect-video min-h-44 overflow-hidden rounded-md border border-accent/40 bg-canvas">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View ${participant.name}'s screen share`}
        className="group flex size-full flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:bg-hover focus-visible:bg-hover"
      >
        <span className="grid size-11 place-items-center rounded-pill border border-accent/25 bg-accent/10 text-accent">
          <MonitorUp className="size-5" aria-hidden="true" />
        </span>
        <span className="text-meta font-semibold text-ink">{label} is sharing a screen</span>
        <span className="text-caption text-accent group-hover:underline">Click to view</span>
      </button>
    </li>
  );
}

/**
 * Fullscreen-capable viewer for a participant's screen share. Uses the live
 * LiveKit track and closes when the share ends. "Actual size" renders the
 * stream at its native resolution inside a scroll container so viewers can pan
 * around sharp text instead of reading a shrunken fit-to-window image.
 */
export function ScreenShareViewer({
  participant,
  onClose,
}: {
  participant: VoiceParticipantInfo;
  onClose: () => void;
}) {
  const voice = useVoice();
  const name = participant.name;
  const isLocal = participant.isLocal;
  const track = findTrack(voice.livekitRoom, participant.identity, 'screen_share');
  const rootRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [actualSize, setActualSize] = useState(false);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const root = rootRef.current;
    return () => {
      if (root && document.fullscreenElement === root) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  async function toggleFullscreen() {
    const root = rootRef.current;
    if (!root) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      // The browser may refuse fullscreen; the viewer stays open normally.
    }
  }

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} screen share`}
      className="fixed inset-0 z-[60] flex flex-col bg-media p-3 sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-meta font-medium text-canvas">
          <MonitorUp className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {name}
            {isLocal ? ' (you)' : ''} is sharing a screen
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {track ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActualSize((value) => !value)}
              aria-label={
                actualSize
                  ? 'Fit screen share to the window'
                  : 'View screen share at actual size'
              }
            >
              {actualSize ? (
                <ZoomOut className="size-4" aria-hidden="true" />
              ) : (
                <ZoomIn className="size-4" aria-hidden="true" />
              )}
              {actualSize ? 'Fit screen' : 'Actual size'}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreen ? 'Exit fullscreen' : 'View screen share in fullscreen'}
          >
            {fullscreen ? (
              <Minimize className="size-4" aria-hidden="true" />
            ) : (
              <Maximize className="size-4" aria-hidden="true" />
            )}
            {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose} aria-label="Close screen share">
            <X className="size-4" aria-hidden="true" /> Close
          </Button>
        </div>
      </div>
      <div
        className={cn(
          'relative min-h-0 flex-1 rounded-md border border-line/30 bg-media',
          actualSize ? 'overflow-auto overscroll-contain' : 'overflow-hidden',
        )}
      >
        {track ? (
          actualSize ? (
            <div
              className="relative m-auto"
              style={{
                width: videoSize?.width ?? 1280,
                height: videoSize?.height ?? 720,
              }}
            >
              <TrackVideo track={track} muted fit="contain" onSize={setVideoSize} />
            </div>
          ) : (
            <TrackVideo track={track} muted fit="contain" onSize={setVideoSize} />
          )
        ) : (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-meta text-canvas">
            Connecting to the screen share…
          </p>
        )}
      </div>
    </div>
  );
}

function TrackVideo({
  track,
  muted = false,
  mirrored = false,
  fit = 'cover',
  onSize,
}: {
  track: Track;
  muted?: boolean;
  mirrored?: boolean;
  fit?: 'cover' | 'contain';
  onSize?: (size: { width: number; height: number }) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);

  useEffect(() => {
    const element = ref.current;
    if (!element || !onSize) return;
    const report = () => {
      if (element.videoWidth > 0 && element.videoHeight > 0) {
        onSize({ width: element.videoWidth, height: element.videoHeight });
      }
    };
    element.addEventListener('loadedmetadata', report);
    element.addEventListener('resize', report);
    report();
    return () => {
      element.removeEventListener('loadedmetadata', report);
      element.removeEventListener('resize', report);
    };
  }, [onSize]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cn(
        'pointer-events-none absolute inset-0 size-full',
        fit === 'contain' ? 'object-contain' : 'object-cover',
        mirrored && '-scale-x-100',
      )}
    />
  );
}
