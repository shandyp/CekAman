'use client';

import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ elderMode?: boolean }> = ({ elderMode = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          elderMode ? 'min-h-[48px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Pasang Aplikasi</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            elderMode ? 'min-h-[48px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Pasang di iPhone</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-slate-900">
                  Pasang CekAman di iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan pasang aplikasi"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-3 text-slate-700 text-base leading-relaxed list-decimal list-inside">
                <li>
                  Ketuk tombol <span className="font-semibold inline-flex items-center gap-1"><Share className="w-4 h-4 inline" /> Bagikan (Share)</span> di bilah Safari bawah.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <span className="font-semibold">Tambahkan ke Layar Utama (Add to Home Screen)</span>.
                </li>
                <li>
                  Ketuk <span className="font-semibold">Tambah (Add)</span> agar mudah dibuka keluarga kapan saja.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[48px] rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 z-40 flex items-center gap-2.5 rounded-xl bg-amber-900 text-white px-4 py-2.5 text-sm font-medium border border-amber-700"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline — Pemindai pesan, media, dan brankas lokal tetap aktif.</span>
    </div>
  );
};
