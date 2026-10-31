import type { ReactNode } from 'react';
import { loadAppShell } from '@/lib/server-data';
import { AppShell } from '@/components/app-shell';
import { PreferencesSync } from '@/components/preferences-sync';
import { RealtimeProvider } from '@/components/realtime/realtime-provider';
import { VoiceProvider } from '@/components/voice/voice-provider';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const data = await loadAppShell();

  return (
    <>
      <PreferencesSync preferences={data.me.preferences} />
      <RealtimeProvider
        initialUnseen={data.unseen}
        presence={data.me.preferences.presenceVisibility}
      >
        <VoiceProvider>
          <AppShell
            me={data.me}
            hubs={data.hubs}
            conversations={data.conversations}
            unseen={data.unseen}
            dmEnabled={data.flags.dm}
          >
            {children}
          </AppShell>
        </VoiceProvider>
      </RealtimeProvider>
    </>
  );
}
