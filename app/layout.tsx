import type { Metadata, Viewport } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0F766E',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'CekAman — Anti-Penipuan & Verifikasi Deepfake',
  description:
    'Anti-penipuan & verifikasi deepfake untuk keluarga: pemindai pesan dan tautan berbahaya, pemeriksa anomali media, radar komunitas real-time, serta brankas kata sandi darurat.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'CekAman',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'CekAman — Anti-Penipuan & Verifikasi Deepfake',
    description:
      'Pemeriksa cepat pesan penipuan, file .apk, anomali audio/gambar deepfake, radar nomor penipu real-time, dan brankas kata sandi keluarga.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CekAman — Anti-Penipuan & Verifikasi Deepfake',
    description:
      'Pemeriksa cepat pesan penipuan, file .apk, anomali audio/gambar deepfake, radar nomor penipu real-time, dan brankas kata sandi keluarga.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="antialiased selection:bg-teal-100 selection:text-teal-950">
        <ErrorBoundary>{children}</ErrorBoundary>
      </body>
    </html>
  );
}
