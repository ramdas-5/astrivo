'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AudioLines,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  PlugZap,
  TriangleAlert,
  Video,
} from 'lucide-react';
import type { RoomDto } from '@astrivo/contracts';
import { useVoice } from '@/components/voice/voice-provider';
import { ParticipantTile, ScreenShareTile } from '@/components/voice/voice-tile';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InlineAlert } from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';

interface VoiceRoomProps {
  room: RoomDto;
  hub: { id: string; name: string };
  me: { id: string; displayName: string; color: string };
  permissions: { connect: boolean; speak: boolean; camera: boolean; screen: boolean };
  mediaAvailable: boolean;
  timedOut: boolean;
}

export function VoiceRoomView({
  room,
  hub,
  me,
  permissions,
  mediaAvailable,
  timedOut,
}: VoiceRoomProps) {
  const voice = useVoice();
  const [joinMic, setJoinMic] = useState(permissions.speak);
  const [joinCamera, setJoinCamera] = useState(false);
  const [joinScreen, setJoinScreen] = useState(false);

  const connectedHere =
    voice.activeRoom?.roomId === room.id && voice.status === 'connected';
  const connectingHere = voice.activeRoom?.roomId === room.id && voice.status === 'connecting';
  const elsewhere = voice.activeRoom && voice.activeRoom.roomId !== room.id;
  const roster = connectedHere ? voice.participants : [];
  const shareParticipant = roster.find((participant) => participant.screen);

  async function join() {
    await voice.join(
      { roomId: room.id, hubId: hub.id, name: room.name },
      { microphone: joinMic, camera: joinCamera, screen: joinScreen },
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/30 bg-canvas/95 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <VolumeIcon />
          <div>
            <h1 className="text-body-strong font-semibold">{room.name}</h1>
            <p className="text-caption text-muted">
              {hub.name} · {connectedHere ? `${roster.length} connected` : 'Voice room'}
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

      <div className="scroll-contained flex-1 px-4 py-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
          {room.topic ? (
            <p className="text-meta text-ink-secondary">{room.topic}</p>
          ) : (
            <p className="text-meta text-muted">
              A live voice room. Joining requests microphone access only when you choose it.
            </p>
          )}

          {!mediaAvailable ? (
            <InlineAlert tone="warning" title="Voice and video are not configured on this deployment">
              An administrator must set <code>LIVEKIT_URL</code>, <code>LIVEKIT_API_KEY</code> and{' '}
              <code>LIVEKIT_API_SECRET</code>. Until then this page will not pretend a call exists.
            </InlineAlert>
          ) : null}

          {timedOut ? (
            <InlineAlert tone="danger" title="You are timed out in this Hub">
              Timeouts block messages and media. Check the room again after your timeout expires.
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
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Call participants">
                {shareParticipant ? (
                  <ScreenShareTile
                    identity={shareParticipant.identity}
                    name={shareParticipant.name}
                  />
                ) : null}
                {roster.map((participant) => (
                  <ParticipantTile key={participant.identity} participant={participant} />
                ))}
              </ul>

              {roster.length <= 1 ? (
                <p className="rounded-sm border border-dashed border-line/40 px-4 py-3 text-center text-meta text-muted">
                  You are the first person here. Others will appear when they join — this list is
                  live, not decorative.
                </p>
              ) : null}

              <div className="raised-surface sticky bottom-3 mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-md border border-line/45 bg-sidebar px-3 py-2">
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
                <Button
                  variant={voice.screen ? 'secondary' : 'quiet'}
                  onClick={() => void voice.toggleScreen()}
                  disabled={!voice.grants?.screen || voice.busy}
                  aria-label={voice.screen ? 'Stop screen share' : 'Share screen'}
                  title={voice.grants?.screen ? undefined : 'Your role cannot share a screen here.'}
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
              </div>

              <p className="text-center text-caption text-muted">
                Token grants: microphone {voice.grants?.microphone ? 'allowed' : 'not allowed'} ·
                camera {voice.grants?.camera ? 'allowed' : 'not allowed'} · screen{' '}
                {voice.grants?.screen ? 'allowed' : 'not allowed'}
              </p>
            </>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <section className="flex flex-col items-center justify-center gap-4 rounded-md border border-line/35 bg-canvas p-8">
                <span className="relative">
                  <Avatar name={me.displayName} color={me.color} size="xl" />
                  <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-pill border border-line/50 bg-surface text-ink-secondary">
                    <AudioLines className="size-3.5" aria-hidden="true" />
                  </span>
                </span>
                <div className="text-center">
                  <p className="text-meta font-medium">{me.displayName}</p>
                  <p className="text-caption text-muted">
                    {connectingHere ? 'Connecting…' : 'Not connected'}
                  </p>
                </div>
                {connectingHere ? (
                  <p className="text-caption text-muted">Negotiating media with LiveKit…</p>
                ) : (
                  <p className="max-w-xs text-center text-caption text-muted">
                    Your camera stays off until you turn it on. Astrivo never fabricates participants
                    or tracks.
                  </p>
                )}
              </section>

              <section className="flex flex-col gap-4 rounded-md border border-line/35 bg-surface p-5">
                <div>
                  <h2 className="text-section font-semibold">Before you join</h2>
                  <p className="mt-1 text-meta text-muted">
                    Choose what to publish. You can change this after joining.
                  </p>
                </div>

                <fieldset className="flex flex-col gap-3" disabled={!mediaAvailable || timedOut}>
                  <legend className="sr-only">Publish on join</legend>
                  <ToggleRow
                    checked={joinMic}
                    onChange={setJoinMic}
                    disabled={!permissions.speak}
                    icon={<Mic className="size-4" aria-hidden="true" />}
                    label="Microphone"
                    hint={permissions.speak ? 'Requested only after you join.' : 'Your role cannot speak here.'}
                  />
                  <ToggleRow
                    checked={joinCamera}
                    onChange={setJoinCamera}
                    disabled={!permissions.camera}
                    icon={<Video className="size-4" aria-hidden="true" />}
                    label="Camera"
                    hint={permissions.camera ? 'Publishes video to everyone in the room.' : 'Your role cannot publish video here.'}
                  />
                  <ToggleRow
                    checked={joinScreen}
                    onChange={setJoinScreen}
                    disabled={!permissions.screen}
                    icon={<MonitorUp className="size-4" aria-hidden="true" />}
                    label="Share screen"
                    hint={permissions.screen ? 'Your browser will ask which surface to share.' : 'Your role cannot share a screen here.'}
                  />
                </fieldset>

                <Button
                  size="lg"
                  onClick={() => void join()}
                  loading={connectingHere || voice.busy}
                  loadingLabel="Joining…"
                  disabled={!mediaAvailable || timedOut}
                >
                  {mediaAvailable ? 'Join voice room' : 'Media unavailable'}
                </Button>

                {!mediaAvailable ? (
                  <p className="flex items-start gap-2 text-caption text-warning">
                    <PlugZap className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    Joining is disabled because the server cannot issue a media token.
                  </p>
                ) : null}
                {timedOut ? (
                  <p className="flex items-start gap-2 text-caption text-danger">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    You cannot join media while timed out.
                  </p>
                ) : null}
              </section>
            </div>
          )}

          <section className="rounded-md border border-line/35 bg-surface/60 p-4">
            <h2 className="text-meta font-semibold">How this room behaves</h2>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-caption text-muted">
              <li>Media travels over WebRTC through LiveKit; Astrivo only issues scoped grants.</li>
              <li>Leaving ends your participation. Closing the tab may keep your seat until the gateway revalidates.</li>
              <li>Moderators can remove you from voice if they hold voice moderation permission.</li>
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
    <span className="grid size-9 place-items-center rounded-sm border border-line/40 bg-raised text-accent">
      <AudioLines className="size-4" aria-hidden="true" />
    </span>
  );
}

function ToggleRow({
  checked,
  onChange,
  disabled,
  icon,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <label
      className={cn(
        'flex items-start gap-3 rounded-sm border border-line/35 bg-canvas px-3 py-2',
        disabled && 'opacity-60',
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        className="mt-1 size-4 accent-[var(--ast-accent)]"
      />
      <span className="flex-1">
        <span className="flex items-center gap-2 text-meta">
          {icon}
          {label}
        </span>
        <span className="mt-0.5 block text-caption text-muted">{hint}</span>
      </span>
    </label>
  );
}
