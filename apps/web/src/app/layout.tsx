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
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#211914"/><g fill="none" stroke="#D4B08F" stroke-width="1.7"><ellipse cx="16" cy="16" rx="12" ry="5.6" transform="rotate(-24 16 16)"/><ellipse cx="16" cy="16" rx="12" ry="5.6" transform="rotate(38 16 16)" opacity=".55"/></g><circle cx="16" cy="16" r="3" fill="#F5E9D8"/></svg>',
        )}`,
        type: 'image/svg+xml',
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#17120f' },
    { media: '(prefers-color-scheme: light)', color: '#f6ebdd' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem('astrivo-theme');
    var preference = stored === 'light' || stored === 'dark' ? stored : null;
    var dark = preference ? preference === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var density = localStorage.getItem('astrivo-density');
    if (density === 'compact' || density === 'comfortable') document.documentElement.dataset.density = density;
    if (localStorage.getItem('astrivo-reduced-motion') === 'true') document.documentElement.dataset.reducedMotion = 'true';
  } catch (error) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
