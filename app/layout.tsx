import type { Metadata, Viewport } from 'next';
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Ethiopic,
  Space_Grotesk,
} from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Toaster } from 'sonner';
import AuthProvider from '@/components/AuthProvider';
import InstallPrompt from '@/components/InstallPrompt';
import MatchReadyBar from '@/components/MatchReadyBar';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  display: 'swap',
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  display: 'swap',
});

const notoSansEthiopic = Noto_Sans_Ethiopic({
  variable: '--font-ethiopic',
  subsets: ['ethiopic'],
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#090b10',
};

export const metadata: Metadata = {
  title: 'TypeRace — Real-time Multiplayer Typing',
  description:
    'Race your friends and global opponents in real-time multiplayer typing battles. Built with Next.js, Prisma, and Pusher.',
  icons: {
    icon: '/icons/icon-192x192.png',
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'TypeRace',
  },
  openGraph: {
    title: 'TypeRace — Real-time Multiplayer Typing',
    description:
      'Race your friends and global opponents in real-time multiplayer typing battles.',
    type: 'website',
    siteName: 'TypeRace',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable} ${notoSansEthiopic.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#090b10] text-slate-50 pb-16 md:pb-[env(safe-area-inset-bottom)]">
        <AuthProvider>
          {children}
          <MatchReadyBar />
          <InstallPrompt />
        </AuthProvider>
        <Toaster richColors theme="dark" position="bottom-right" />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
