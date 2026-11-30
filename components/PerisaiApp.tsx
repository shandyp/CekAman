'use client';

import React, { useEffect, useState } from 'react';
import {
  Eye,
  FileSearch,
  KeyRound,
  LogOut,
  Mail,
  MessageSquareWarning,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import {
  type AppAuthUser,
  googleSignIn,
  initAuth,
  logout,
  testConnection,
} from '@/lib/firebase';
import { getElderMode, getSafeWordConfig, setElderMode } from '@/lib/storage';
import { MessageScannerTab } from './MessageScannerTab';
import { MediaInspectorTab } from './MediaInspectorTab';
import { CommunityRadarTab } from './CommunityRadarTab';
import { VaultGuideTab } from './VaultGuideTab';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { LandingGate } from './LandingGate';
import { SendEmailModal, type EmailReportPayload } from './SendEmailModal';

type ActiveTab = 'pemindai' | 'media' | 'radar' | 'brankas';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'pemindai', label: 'Pemindai', mobileLabel: 'Pemindai', Icon: MessageSquareWarning },
  { id: 'media', label: 'Media', mobileLabel: 'Media', Icon: FileSearch },
  { id: 'radar', label: 'Radar', mobileLabel: 'Radar', Icon: Radio },
  { id: 'brankas', label: 'Brankas', mobileLabel: 'Brankas', Icon: KeyRound },
];

export const PerisaiApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pemindai');
  const [elderMode, setElderModeState] = useState(false);
  const [hasSafeWord, setHasSafeWord] = useState(false);

  const [authInitialized, setAuthInitialized] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<AppAuthUser | null>(null);
  const [hasGmailToken, setHasGmailToken] = useState(false);
  const [reauthEmail, setReauthEmail] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailPayload, setEmailPayload] = useState<EmailReportPayload | null>(null);

  useEffect(() => {
    const syncSafe = () => {
      const cfg = getSafeWordConfig();
      setHasSafeWord(cfg.safeWord.length >= 3);
    };
    queueMicrotask(() => {
      setElderModeState(getElderMode());
      syncSafe();
    });
    window.addEventListener('perisai-vault-updated', syncSafe);
    testConnection();

    const unsubscribeAuth = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setHasGmailToken(Boolean(token));
        setReauthEmail(null);
        setNeedsAuth(false);
        setAuthInitialized(true);
      },
      (existingUser) => {
        setUser(existingUser);
        setHasGmailToken(false);
        setReauthEmail(existingUser?.email || null);
        setNeedsAuth(true);
        setAuthInitialized(true);
      }
    );

    return () => {
      window.removeEventListener('perisai-vault-updated', syncSafe);
      unsubscribeAuth();
    };
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError('');
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasGmailToken(Boolean(result.accessToken));
      setReauthEmail(null);
      setNeedsAuth(false);
      setAuthInitialized(true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan jendela pop-up tidak diblokir peramban.';
      setAuthError(message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setHasGmailToken(false);
    setReauthEmail(null);
    setNeedsAuth(true);
    setEmailModalOpen(false);
    setEmailPayload(null);
  };

  const handleOpenSendEmail = (payload: EmailReportPayload) => {
    setEmailPayload(payload);
    setEmailModalOpen(true);
  };

  const toggleElderMode = () => {
    const next = !elderMode;
    setElderModeState(next);
    setElderMode(next);
  };

  if (!authInitialized || needsAuth || !user) {
    return (
      <>
        <LandingGate
          onLogin={handleGoogleLogin}
          isLoggingIn={isLoggingIn}
          authError={authError}
          reauthEmail={reauthEmail}
        />
        <OfflineIndicator />
      </>
    );
  }

  const connectedEmail = user.email || '';

  return (
    <div
      className={`min-h-screen flex flex-col ${
        elderMode ? 'bg-white text-slate-950' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('pemindai');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CekAman
          </a>

          <nav aria-label="Menu utama" className="hidden lg:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active ? 'text-teal-800' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-700 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6"
      >
        {/* Hero / Workspace Toolbar */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-200">
          <div className="space-y-2 max-w-2xl">
            <p className={`font-semibold text-teal-800 ${elderMode ? 'text-base' : 'text-xs'}`}>
              Akun terhubung: <span className="font-mono">{connectedEmail}</span> ·{' '}
              {hasGmailToken ? 'Izin Gmail Aktif' : 'Privasi Lokal Perangkat'}
            </p>
            <h1
              className={`font-bold tracking-tight text-slate-900 text-balance leading-tight ${
                elderMode ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              Verifikasi Pesan, Suara, dan Rekening Sebelum Mengirim Uang
            </h1>
            <p className={`text-slate-600 leading-relaxed ${elderMode ? 'text-lg' : 'text-sm sm:text-base'}`}>
              Lindungi orang tua dan anggota keluarga dari jebakan file .apk, tautan tiruan, bukti transfer suntingan, dan kirim hasil pemeriksaan langsung ke email Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleElderMode}
              aria-pressed={elderMode}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                elderMode
                  ? 'min-h-[52px] px-5 bg-slate-900 border-slate-900 text-white text-base'
                  : 'min-h-[44px] px-4 bg-white border-slate-300 text-slate-800 hover:bg-slate-50 text-sm'
              }`}
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>{elderMode ? 'Mode Lansia: Aktif' : 'Aktifkan Mode Lansia'}</span>
            </button>

            <PWAInstallButton elderMode={elderMode} />

            <button
              type="button"
              onClick={() => setActiveTab('brankas')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap ${
                elderMode ? 'min-h-[52px] px-4 text-base' : 'min-h-[44px] px-3.5 text-sm'
              }`}
            >
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${hasSafeWord ? 'text-emerald-700' : 'text-amber-700'}`}
              />
              <span>{hasSafeWord ? 'Sandi Keluarga Siap' : 'Atur Sandi Keluarga'}</span>
            </button>

            <div
              className={`inline-flex items-center gap-2 text-slate-600 ${
                elderMode ? 'text-base' : 'text-xs'
              }`}
            >
              <Mail className="w-4 h-4 text-teal-800 shrink-0" />
              <span className="font-mono truncate max-w-[200px]">{connectedEmail}</span>
            </div>
          </div>
        </section>

        {/* Active Module Viewport */}
        {activeTab === 'pemindai' && (
          <MessageScannerTab
            elderMode={elderMode}
            onNavigateVault={() => setActiveTab('brankas')}
            onSendEmail={handleOpenSendEmail}
          />
        )}
        {activeTab === 'media' && (
          <MediaInspectorTab
            elderMode={elderMode}
            onNavigateVault={() => setActiveTab('brankas')}
            onSendEmail={handleOpenSendEmail}
          />
        )}
        {activeTab === 'radar' && <CommunityRadarTab elderMode={elderMode} />}
        {activeTab === 'brankas' && (
          <VaultGuideTab elderMode={elderMode} onSendEmail={handleOpenSendEmail} />
        )}
      </main>

      <footer className="hidden lg:block border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            CekAman · Kata sandi keluarga &amp; berkas media tetap diproses lokal di perangkat Anda.
          </span>
          <span>Skor deteksi adalah indikator peringatan dini, bukan jaminan mutlak.</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Navigasi seluler"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.Icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-teal-800 font-bold' : 'text-slate-600 font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <SendEmailModal
        key={emailModalOpen ? (emailPayload?.subject ?? 'open') : 'closed'}
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        connectedEmail={connectedEmail}
        payload={emailPayload}
        elderMode={elderMode}
        onTokenRefreshed={(_newToken, email) => {
          setHasGmailToken(true);
          setNeedsAuth(false);
          setReauthEmail(null);
          if (user && !user.email && email) {
            setAuthError('');
          }
        }}
      />

      <OfflineIndicator />
    </div>
  );
};
