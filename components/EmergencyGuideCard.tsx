'use client';

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Hand, KeyRound, PhoneCall } from 'lucide-react';
import {
  getFamilyMembers,
  getSafeWordConfig,
  type FamilyMember,
} from '@/lib/storage';

interface EmergencyGuideCardProps {
  elderMode: boolean;
  onNavigateVault?: () => void;
}

export const EmergencyGuideCard: React.FC<EmergencyGuideCardProps> = ({
  elderMode,
  onNavigateVault,
}) => {
  const [safeWord, setSafeWord] = useState('');
  const [safeHint, setSafeHint] = useState('');
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [revealWord, setRevealWord] = useState(false);

  useEffect(() => {
    const syncLocal = () => {
      const cfg = getSafeWordConfig();
      setSafeWord(cfg.safeWord);
      setSafeHint(cfg.hint);
      setMembers(getFamilyMembers());
    };
    queueMicrotask(syncLocal);
    window.addEventListener('perisai-vault-updated', syncLocal);
    return () => window.removeEventListener('perisai-vault-updated', syncLocal);
  }, []);

  const steps = [
    {
      num: '01',
      title: 'Tahan Transfer',
      desc: 'Jangan kirim uang, jangan klik tautan, dan jangan instal file apa pun meski pengirim mendesak darurat.',
      Icon: Hand,
    },
    {
      num: '02',
      title: 'Tanya Kata Sandi Rahasia',
      desc: safeWord
        ? 'Minta penelepon atau pengirim pesan menyebutkan Kata Sandi Rahasia Keluarga sebelum percaya.'
        : 'Tetapkan Kata Sandi Rahasia Keluarga di menu Brankas agar seluruh keluarga punya kode verifikasi.',
      Icon: KeyRound,
    },
    {
      num: '03',
      title: 'Telepon Nomor Lama',
      desc: 'Tutup pesan dari nomor baru, lalu hubungi langsung nomor telepon lama keluarga yang sudah tersimpan.',
      Icon: PhoneCall,
    },
  ];

  return (
    <section
      aria-label="Panduan Darurat 3 Langkah"
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3
            className={`font-bold text-slate-900 ${
              elderMode ? 'text-2xl' : 'text-lg'
            }`}
          >
            Protokol Verifikasi Keluarga (3 Langkah)
          </h3>
          <p className={`text-slate-600 mt-0.5 ${elderMode ? 'text-lg' : 'text-sm'}`}>
            Lakukan urutan ini setiap kali ada permintaan transfer atau kabar darurat.
          </p>
        </div>

        {onNavigateVault && (
          <button
            type="button"
            onClick={onNavigateVault}
            className={`inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              elderMode ? 'min-h-[52px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
            }`}
          >
            Kelola Sandi &amp; Kontak
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-slate-200">
        {steps.map((step) => {
          const Icon = step.Icon;
          return (
            <div key={step.num} className="space-y-2 pt-2">
              <div className="flex items-center gap-2.5 text-teal-800">
                <span className="font-mono text-sm font-bold tabular-nums">{step.num}.</span>
                <Icon className="w-5 h-5 shrink-0" />
                <h4 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
                  {step.title}
                </h4>
              </div>
              <p className={`text-slate-700 leading-relaxed ${elderMode ? 'text-lg' : 'text-sm'}`}>
                {step.desc}
              </p>
            </div>
          );
        })}
      </div>

      {(safeWord || members.length > 0) && (
        <div className="pt-4 border-t border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {safeWord && (
            <div className="flex flex-wrap items-center gap-3">
              <span className={`font-medium text-slate-600 ${elderMode ? 'text-lg' : 'text-sm'}`}>
                Kata Sandi Rahasia Tersimpan (Lokal):
              </span>
              <span className="font-mono font-bold text-slate-900 tracking-wide text-base">
                {revealWord ? safeWord : '••••••••••••'}
              </span>
              {safeHint && !revealWord && (
                <span className="text-sm text-slate-500">· Petunjuk: {safeHint}</span>
              )}
              <button
                type="button"
                onClick={() => setRevealWord((prev) => !prev)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                {revealWord ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{revealWord ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>
          )}

          {members.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-slate-600 font-medium ${elderMode ? 'text-base' : 'text-xs'}`}>
                Telepon Nomor Lama:
              </span>
              {members.slice(0, 3).map((m) => (
                <a
                  key={m.id}
                  href={`tel:${m.trustedPhone.replace(/[^+\d]/g, '')}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 font-semibold hover:bg-teal-100 transition-colors whitespace-nowrap ${
                    elderMode ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-sm'
                  }`}
                >
                  <PhoneCall className="w-4 h-4 shrink-0" />
                  <span>{m.name}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
