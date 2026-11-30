'use client';

import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import type { RiskLevel } from '@/lib/storage';

interface RiskBadgeBannerProps {
  riskLevel: RiskLevel;
  title: string;
  subtitle: string;
  speechSummary?: string;
  elderMode: boolean;
}

export const RiskBadgeBanner: React.FC<RiskBadgeBannerProps> = ({
  riskLevel,
  title,
  subtitle,
  speechSummary,
  elderMode,
}) => {
  const [speaking, setSpeaking] = useState(false);

  const config = {
    aman: {
      container: 'bg-emerald-50 border-emerald-300 text-emerald-950',
      iconWrap: 'text-emerald-700',
      label: 'STATUS: AMAN',
      Icon: ShieldCheck,
    },
    waspada: {
      container: 'bg-amber-50 border-amber-300 text-amber-950',
      iconWrap: 'text-amber-700',
      label: 'STATUS: WASPADA',
      Icon: ShieldAlert,
    },
    berbahaya: {
      container: 'bg-red-50 border-red-300 text-red-950',
      iconWrap: 'text-red-700',
      label: 'STATUS: BERBAHAYA',
      Icon: ShieldAlert,
    },
  }[riskLevel];

  const Icon = config.Icon;

  const toggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = speechSummary || `${config.label}. ${title}. ${subtitle}`;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = elderMode ? 0.9 : 1.0;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div
      role="region"
      aria-live="polite"
      className={`rounded-2xl border p-5 sm:p-6 ${config.container}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className={`mt-0.5 shrink-0 ${config.iconWrap}`}>
            <Icon className={elderMode ? 'w-9 h-9' : 'w-7 h-7'} />
          </div>
          <div className="space-y-1.5">
            <p
              className={`font-bold tracking-tight ${
                elderMode ? 'text-base' : 'text-xs'
              }`}
            >
              {config.label}
            </p>
            <h3
              className={`font-bold leading-snug ${
                elderMode ? 'text-2xl' : 'text-lg sm:text-xl'
              }`}
            >
              {title}
            </h3>
            <p className={`leading-relaxed opacity-90 ${elderMode ? 'text-lg' : 'text-sm'}`}>
              {subtitle}
            </p>
          </div>
        </div>

        {typeof window !== 'undefined' && 'speechSynthesis' in window && (
          <button
            type="button"
            onClick={toggleSpeak}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border border-current/25 bg-white/80 font-semibold hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              elderMode ? 'min-h-[52px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
            }`}
          >
            {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{speaking ? 'Hentikan Suara' : 'Bacakan Hasil'}</span>
          </button>
        )}
      </div>

      <div
        className={`mt-4 pt-3 border-t border-current/15 flex items-start gap-2 opacity-85 ${
          elderMode ? 'text-base' : 'text-xs'
        }`}
      >
        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Penafian: Skor deteksi berfungsi sebagai indikator peringatan dini, bukan jaminan mutlak. Verifikasi langsung ke nomor lama tetap dianjurkan.
        </span>
      </div>
    </div>
  );
};
