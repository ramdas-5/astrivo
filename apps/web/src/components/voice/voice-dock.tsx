'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  SwitchCamera,
} from 'lucide-react';
import { useVoice } from '@/components/voice/voice-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function VoiceDock() {
  const voice = useVoice();
  const pathname = usePathname();
  if (!voice.activeRoom) return null;

  const onOwnRoomPage = pathname === `/h/${voice.activeRoom.hubId}/voice/${voice.activeRoom.roomId}`;

  return (
    <div
      role="region"
      aria-label="Active voice call"
      className={cn(
        'fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl flex-wrap items-center gap-2 rounded-md border border-line/50 bg-surface px-3 py-2 shadow-overlay sm:left-auto sm:right-4 sm:mx-0',
        onOwnRoomPage && 'hidden',
      )}
    >
      <span
        className={cn(
          'size-2.5 rounded-full',
          voice.status === 'connected' ? 'bg-success' : 'bg-warning',
        )}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-meta font-medium">{voice.activeRoom.name}</p>
        <p className="truncate text-caption text-muted">
          {voice.status === 'connected'
            ? `${voice.participants.length} connected`
            : voice.status === 'connecting'
              ? 'Connecting…'
              : voice.status === 'unconfigured'
                ? 'Media not configured'
                : 'Not connected'}
        </p>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant={voice.microphone ? 'secondary' : 'quiet'}
          size="icon"
          onClick={() => void voice.toggleMicrophone()}
          disabled={!voice.grants?.microphone || voice.status !== 'connected'}
          aria-label={voice.microphone ? 'Mute microphone' : 'Unmute microphone'}
          title={voice.grants?.microphone ? undefined : 'Your role cannot speak in this room.'}
        >
          {voice.microphone ? <Mic className="size-4" /> : <MicOff className="size-4" />}
        </Button>
        <Button
          variant={voice.camera ? 'secondary' : 'quiet'}
          size="icon"
          onClick={() => void voice.toggleCamera()}
          disabled={!voice.grants?.camera || voice.status !== 'connected'}
          aria-label={voice.camera ? 'Turn camera off' : 'Turn camera on'}
          title={voice.grants?.camera ? undefined : 'Your role cannot publish video here.'}
        >
          {voice.camera ? <Camera className="size-4" /> : <CameraOff className="size-4" />}
        </Button>
        {voice.camera ? (
          <Button
            variant="quiet"
            size="icon"
            onClick={() => void voice.switchCamera()}
            disabled={!voice.grants?.camera || voice.status !== 'connected'}
            aria-label="Switch camera"
            title="Switch between front and back camera"
          >
            <SwitchCamera className="size-4" />
          </Button>
        ) : null}
        <Button
          variant={voice.screen ? 'secondary' : 'quiet'}
          size="icon"
          onClick={() => void voice.toggleScreen()}
          disabled={!voice.grants?.screen || voice.status !== 'connected' || !voice.screenSupported}
          aria-label={voice.screen ? 'Stop screen share' : 'Share your screen'}
          title={
            !voice.grants?.screen
              ? 'Your role cannot share a screen here.'
              : !voice.screenSupported
                ? 'Screen sharing is not available on this device. Use a computer.'
                : undefined
          }
        >
          <MonitorUp className="size-4" />
        </Button>
        {!onOwnRoomPage ? (
          <Link
            href={`/h/${voice.activeRoom.hubId}/voice/${voice.activeRoom.roomId}`}
            className="grid size-10 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
            aria-label="Open voice room"
            title="Open voice room"
          >
            <AudioLines className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
        <Button
          variant="destructive"
          size="icon"
          onClick={() => void voice.leave()}
          aria-label="Leave voice call"
          title="Leave call"
        >
          <PhoneOff className="size-4" />
        </Button>
        <Button
          variant={voice.soundEnabled ? 'quiet' : 'secondary'}
          size="icon"
          onClick={voice.toggleSound}
          aria-label={voice.soundEnabled ? 'Pause room sounds' : 'Play room sounds'}
          title={voice.soundEnabled ? 'Pause room sounds' : 'Play room sounds'}
        >
          {voice.soundEnabled ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
      </div>
    </div>
  );
}
