'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AudioLines,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  MonitorUp,
  Pause,
  PhoneOff,
  Play,
  PlugZap,
  SwitchCamera,
} from 'lucide-react';
import type { RoomDto, VoiceParticipantDto } from '@astrivo/contracts';
import { useVoice } from '@/components/voice/voice-provider';
import {
  ParticipantTile,
  ScreenShareCard,
  ScreenShareViewer,
} from '@/components/voice/voice-tile';
import { apiFetch } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InlineAlert } from '@/components/ui/empty-state';

const PREVIEW_REFRESH_MS = 8000;

interface VoiceRoomProps {
  room: RoomDto;
  hub: { id: string; name: string };
  me: { id: string; displayName: string; color: string };
  permissions: { connect: boolean; speak: boolean; camera: boolean; screen: boolean };
  mediaAvailable: boolean;
  initialParticipants: VoiceParticipantDto[];
}

export function VoiceRoomView({
  room,
  hub,
  me,
  permissions,
  mediaAvailable,
  initialParticipants,
}: VoiceRoomProps) {
  const voice = useVoice();
  const [previewParticipants, setPreviewParticipants] = useState(initialParticipants);

  const connectedHere =
    voice.activeRoom?.roomId === room.id && voice.status === 'connected';
  const connectingHere = voice.activeRoom?.roomId === room.id && voice.status === 'connecting';
  const elsewhere = voice.activeRoom && voice.activeRoom.roomId !== room.id;
  const roster = connectedHere ? voice.participants : [];
  const screenSharers = roster.filter((participant) => participant.screen);
  const [viewingIdentity, setViewingIdentity] = useState<string | null>(null);
  const viewingShare = viewingIdentity
    ? (screenSharers.find((participant) => participant.identity === viewingIdentity) ?? null)
    : null;

  // Close the viewer when the share ends (state adjustment during render).
  if (viewingIdentity && !viewingShare) setViewingIdentity(null);

  // While previewing, keep the participant list fresh without connecting to
  // the media room or asking for device permissions.
  useEffect(() => {
    if (connectedHere) return;
    let cancelled = false;
    const refresh = () => {
      void apiFetch<VoiceParticipantDto[]>(`/rooms/${room.id}/voice`, { cache: 'no-store' })
        .then((rows) => {
          if (!cancelled) setPreviewParticipants(rows);
        })
        .catch(() => undefined);
    };
    refresh();
    const timer = window.setInterval(refresh, PREVIEW_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [connectedHere, room.id]);

  async function join() {
    await voice.join(
      { roomId: room.id, hubId: hub.id, name: room.name },
      { microphone: permissions.speak, camera: permissions.camera, screen: permissions.screen },
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/30 bg-surface px-4 py-2.5">
        <div className="flex items-center gap-2">
          <VolumeIcon />
          <div>
            <h1 className="text-body-strong font-semibold">{room.name}</h1>
            <p className="text-caption text-muted">
              {hub.name} ·{' '}
              {connectedHere
                ? `${roster.length} connected`
                : `${previewParticipants.length} in room`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!mediaAvailable ? <Badge tone="warning">Media not configured</Badge> : null}
          {connectedHere ? <Badge tone="success">Connected</Badge> : null}
          <Link
            href={`/h/${hub.id}`}
            className="rounded-sm px-2 py-1 text-caption text-ink-secondary hover:bg-hover hover:text-ink"
          >
            Hub home
          </Link>
        </div>
      </header>

      <div className="scroll-contained min-h-0 flex-1 px-4 py-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
          {room.topic ? (
            <p className="text-meta text-ink-secondary">{room.topic}</p>
          ) : (
            <p className="text-meta text-muted">
              A live voice room. Join first; microphone, camera and screen stay off until you turn
              them on.
            </p>
          )}

          {!mediaAvailable ? (
            <InlineAlert tone="warning" title="Voice and video are not configured on this deployment">
              An administrator must set <code>LIVEKIT_URL</code>, <code>LIVEKIT_API_KEY</code> and{' '}
              <code>LIVEKIT_API_SECRET</code>. Until then this page will not pretend a call exists.
            </InlineAlert>
          ) : null}

          {elsewhere ? (
            <InlineAlert tone="info" title={`You are connected to ${voice.activeRoom?.name}`}>
              Joining this room will leave the other call. Use the voice dock to keep the current
              call while browsing.
            </InlineAlert>
          ) : null}

          {voice.error ? (
            <InlineAlert tone="danger" title="Could not join this room">
              <span>{voice.error}</span>
              <button type="button" className="text-link ml-2" onClick={voice.clearError}>
                Dismiss
              </button>
            </InlineAlert>
          ) : null}

          {connectedHere ? (
            <>
              <ul
                className={cn(
                  'grid grid-cols-1 gap-3',
                  roster.length > 1 && 'sm:grid-cols-2',
                  roster.length > 2 && 'lg:grid-cols-3',
                )}
                aria-label="Call participants"
              >
                {screenSharers.map((participant) => (
                  <ScreenShareCard
                    key={`screen-${participant.identity}`}
                    participant={participant}
                    onOpen={() => setViewingIdentity(participant.identity)}
                  />
                ))}
                {roster.map((participant) => (
                  <ParticipantTile key={participant.identity} participant={participant} />
                ))}
              </ul>

              {viewingShare ? (
                <ScreenShareViewer
                  participant={viewingShare}
                  onClose={() => setViewingIdentity(null)}
                />
              ) : null}

              {roster.length <= 1 ? (
                <p className="rounded-sm border border-dashed border-line/40 px-4 py-3 text-center text-meta text-muted">
                  You are the first person here. Others will appear when they join — this list is
                  live, not decorative.
                </p>
              ) : null}

              <div className="raised-surface sticky bottom-3 mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-md border border-line/45 bg-surface px-3 py-2">
                <Button
                  variant={voice.microphone ? 'secondary' : 'quiet'}
                  onClick={() => void voice.toggleMicrophone()}
                  disabled={!voice.grants?.microphone || voice.busy}
                  aria-label={voice.microphone ? 'Mute microphone' : 'Unmute microphone'}
                  title={voice.grants?.microphone ? undefined : 'Your role cannot speak here.'}
                >
                  {voice.microphone ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                  <span className="hidden sm:inline">{voice.microphone ? 'Mute' : 'Unmute'}</span>
                </Button>
                <Button
                  variant={voice.camera ? 'secondary' : 'quiet'}
                  onClick={() => void voice.toggleCamera()}
                  disabled={!voice.grants?.camera || voice.busy}
                  aria-label={voice.camera ? 'Turn camera off' : 'Turn camera on'}
                  title={voice.grants?.camera ? undefined : 'Your role cannot publish video here.'}
                >
                  {voice.camera ? <Camera className="size-4" /> : <CameraOff className="size-4" />}
                  <span className="hidden sm:inline">{voice.camera ? 'Camera off' : 'Camera'}</span>
                </Button>
                {voice.camera ? (
                  <Button
                    variant="quiet"
                    onClick={() => void voice.switchCamera()}
                    disabled={!voice.grants?.camera || voice.busy}
                    aria-label="Switch camera"
                    title="Switch between front and back camera"
                  >
                    <SwitchCamera className="size-4" />
                    <span className="hidden sm:inline">Flip</span>
                  </Button>
                ) : null}
                <Button
                  variant={voice.screen ? 'secondary' : 'quiet'}
                  onClick={() => void voice.toggleScreen()}
                  disabled={!voice.grants?.screen || voice.busy || !voice.screenSupported}
                  aria-label={voice.screen ? 'Stop screen share' : 'Share screen'}
                  title={
                    !voice.grants?.screen
                      ? 'Your role cannot share a screen here.'
                      : !voice.screenSupported
                        ? 'Screen sharing is not available on this device. Use a computer.'
                        : undefined
                  }
                >
                  <MonitorUp className="size-4" />
                  <span className="hidden sm:inline">Screen</span>
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => void voice.leave()}
                  loading={voice.busy}
                  aria-label="Leave voice room"
                >
                  <PhoneOff className="size-4" />
                  <span className="hidden sm:inline">Leave</span>
                </Button>
                <Button
                  variant={voice.soundEnabled ? 'quiet' : 'secondary'}
                  onClick={voice.toggleSound}
                  aria-pressed={voice.soundEnabled}
                  aria-label={voice.soundEnabled ? 'Pause room sounds' : 'Play room sounds'}
                  title={voice.soundEnabled ? 'Pause room sounds' : 'Play room sounds'}
                >
                  {voice.soundEnabled ? <Pause className="size-4" /> : <Play className="size-4" />}
                  <span className="hidden sm:inline">
                    {voice.soundEnabled ? 'Pause sound' : 'Play sound'}
                  </span>
                </Button>
              </div>

              {!voice.screenSupported ? (
                <p className="text-center text-caption text-muted">
                  Screen sharing is not available on this device. Phones and tablets cannot capture
                  a screen from a web browser — use a computer to share.
                </p>
              ) : null}

              <p className="text-center text-caption text-muted">
                Token grants: microphone {voice.grants?.microphone ? 'allowed' : 'not allowed'} ·
                camera {voice.grants?.camera ? 'allowed' : 'not allowed'} · screen{' '}
                {voice.grants?.screen ? 'allowed' : 'not allowed'}
              </p>
            </>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <section
                aria-labelledby="voice-participants-heading"
                className="flex flex-col gap-4 rounded-md border border-line/35 bg-surface p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 id="voice-participants-heading" className="text-section font-semibold">
                      In this room
                    </h2>
                    <p className="mt-1 text-caption text-muted">
                      People currently connected to this voice room.
                    </p>
                  </div>
                  <span aria-live="polite">
                    <Badge tone={previewParticipants.length > 0 ? 'accent' : 'neutral'}>
                      {previewParticipants.length}{' '}
                      {previewParticipants.length === 1 ? 'person' : 'people'}
                    </Badge>
                  </span>
                </div>

                {previewParticipants.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-line/40 px-4 py-10 text-center">
                    <AudioLines className="size-6 text-muted" aria-hidden="true" />
                    <p className="text-meta font-medium">No one is here yet</p>
                    <p className="max-w-xs text-caption text-muted">
                      Be the first to join this voice room.
                    </p>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-2" aria-label="People in this voice room">
                    {previewParticipants.map((participant) => (
                      <li
                        key={participant.userId}
                        className="flex items-center gap-3 rounded-sm border border-line/30 bg-canvas px-3 py-2.5"
                      >
                        <Avatar name={participant.displayName} color={participant.color} />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-meta font-medium">
                            <span className="truncate">{participant.displayName}</span>
                            {participant.userId === me.id ? <Badge tone="accent">You</Badge> : null}
                          </p>
                          <p className="truncate text-caption text-muted">@{participant.username}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                aria-labelledby="join-voice-heading"
                className="flex flex-col gap-4 rounded-md border border-line/35 bg-surface p-5"
              >
                <div>
                  <h2 id="join-voice-heading" className="text-section font-semibold">
                    Join voice room
                  </h2>
                  <p className="mt-1 text-meta text-muted">
                    You join with your microphone, camera and screen off. Turn them on from the call
                    controls whenever you are ready; your browser asks for permission only at that
                    moment.
                  </p>
                </div>

                {!permissions.speak && !permissions.camera && !permissions.screen ? (
                  <p className="rounded-sm border border-line/30 bg-canvas px-3 py-2 text-caption text-muted">
                    Your role can listen in this room but cannot publish microphone, camera or screen.
                  </p>
                ) : null}

                <Button
                  size="lg"
                  onClick={() => void join()}
                  loading={connectingHere || voice.busy}
                  loadingLabel="Joining…"
                  disabled={!mediaAvailable}
                >
                  {mediaAvailable ? 'Join voice room' : 'Media unavailable'}
                </Button>

                {connectingHere ? (
                  <p role="status" className="text-caption text-muted">
                    Negotiating media with LiveKit…
                  </p>
                ) : null}

                {!mediaAvailable ? (
                  <p className="flex items-start gap-2 text-caption text-warning">
                    <PlugZap className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    Joining is disabled because the server cannot issue a media token.
                  </p>
                ) : null}
              </section>
            </div>
          )}

          <section className="rounded-md border border-line/35 bg-surface p-4">
            <h2 className="text-meta font-semibold">How this room behaves</h2>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-caption text-muted">
              <li>Media travels over WebRTC through LiveKit; Astrivo only issues scoped grants.</li>
              <li>
                Microphone, camera and screen permissions are requested only when you turn those
                controls on.
              </li>
              <li>Leaving ends your participation. Closing the tab may keep your seat until the gateway revalidates.</li>
              <li>Screen sharing needs a desktop browser. Phones and tablets cannot capture a screen from a web browser.</li>
              <li>
                Room sounds play in every browser in the room when someone joins or leaves. Use
                Pause sound to silence them in this tab.
              </li>
              <li>A live screen share appears as a card; open it to watch, use Fullscreen, or choose Actual size to scroll the shared screen.</li>
              <li>With your camera on, Flip switches between the front and back camera on phones.</li>
              <li>Hub moderators can remove you from voice when they kick or ban you.</li>
              <li>No participant, speaking indicator or video frame is simulated.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function VolumeIcon() {
  return (
    <span className="grid size-9 place-items-center rounded-sm border border-accent/20 bg-accent/10 text-accent">
      <AudioLines className="size-4" aria-hidden="true" />
    </span>
  );
}
