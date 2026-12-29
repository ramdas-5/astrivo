import '@fontsource-variable/instrument-sans';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/ui/toast';

const appUrl = process.env.APP_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: 'Astrivo — A Universe Where Chats and Voices Meet',
    template: '%s · Astrivo',
  },
  description:
    'Astrivo is a community workspace for persistent conversations, live voice rooms, video and screen sharing. Create a Hub, invite your people, and keep the signal.',
  applicationName: 'Astrivo',
  openGraph: {
    title: 'Astrivo — A Universe Where Chats and Voices Meet',
    description:
      'Persistent chat, live voice and video rooms, and calm community controls in one pressed-material workspace.',
    siteName: 'Astrivo',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: 'Astrivo' },
  icons: {
    icon: [
      {
        url: `data:image/svg+xml,${encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2e4a7d"/><g fill="none" stroke="#ffffff" stroke-width="1.7"><ellipse cx="16" cy="16" rx="12" ry="5.6" transform="rotate(-24 16 16)"/><ellipse cx="16" cy="16" rx="12" ry="5.6" transform="rotate(38 16 16)" opacity=".6"/></g><circle cx="16" cy="16" r="3" fill="#ffffff"/></svg>',
        )}`,
        type: 'image/svg+xml',
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: '#f6f4ef',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
