'use client';

import { useEffect, useRef } from 'react';
import { Mic, MicOff, MonitorUp } from 'lucide-react';
import { Track, type Room } from 'livekit-client';
import { useVoice, type VoiceParticipantInfo } from '@/components/voice/voice-provider';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

function findTrack(room: Room | null, identity: string, source: Track.Source): Track | null {
  if (!room) return null;
  const participant =
    identity === room.localParticipant.identity
      ? room.localParticipant
      : room.remoteParticipants.get(identity);
  if (!participant) return null;
  for (const publication of participant.trackPublications.values()) {
    if (publication.source === source && publication.track) return publication.track;
  }
  return null;
}

export function ParticipantTile({ participant }: { participant: VoiceParticipantInfo }) {
  const voice = useVoice();
  const cameraTrack = findTrack(voice.livekitRoom, participant.identity, Track.Source.Camera);
  const hasVideo = participant.camera && cameraTrack;

  return (
    <li
      className={cn(
        'relative flex min-h-32 flex-col justify-end overflow-hidden rounded-md border bg-canvas p-3 transition-[border-color,box-shadow] duration-[220ms]',
        participant.speaking
          ? 'border-focus shadow-[0_0_0_2px_var(--ast-focus)]'
          : 'border-line/35',
      )}
    >
      {hasVideo ? (
        <TrackVideo track={cameraTrack} muted={participant.isLocal} mirrored={participant.isLocal} />
      ) : (
        <span className="absolute inset-0 grid place-items-center">
          <Avatar name={participant.name} size="xl" />
        </span>
      )}

      <div className="relative z-10 flex items-center justify-between gap-2 rounded-sm bg-canvas/85 px-2 py-1 backdrop-blur-sm">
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

export function ScreenShareTile({ identity, name }: { identity: string; name: string }) {
  const voice = useVoice();
  const track = findTrack(voice.livekitRoom, identity, Track.Source.ScreenShare);
  if (!track) return null;

  return (
    <div className="col-span-full overflow-hidden rounded-md border border-line/35 bg-canvas">
      <div className="flex items-center gap-2 border-b border-line/30 px-3 py-2 text-caption text-ink-secondary">
        <MonitorUp className="size-4 text-accent" aria-hidden="true" />
        {name} is sharing a screen
      </div>
      <div className="relative aspect-video bg-black/60">
        <TrackVideo track={track} muted />
      </div>
    </div>
  );
}

function TrackVideo({
  track,
  muted = false,
  mirrored = false,
}: {
  track: Track;
  muted?: boolean;
  mirrored?: boolean;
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

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cn('absolute inset-0 size-full object-cover', mirrored && '-scale-x-100')}
    />
  );
}
