'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  PhoneCall,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  clearScanHistory,
  getFamilyMembers,
  getSafeWordConfig,
  getScanHistory,
  saveFamilyMembers,
  setSafeWordConfig,
  type FamilyMember,
  type ScanHistoryItem,
} from '@/lib/storage';
import { EmergencyGuideCard } from './EmergencyGuideCard';
import type { EmailReportPayload } from './SendEmailModal';

interface VaultGuideTabProps {
  elderMode: boolean;
  onSendEmail?: (payload: EmailReportPayload) => void;
}

export const VaultGuideTab: React.FC<VaultGuideTabProps> = ({ elderMode, onSendEmail }) => {
  const [safeWord, setSafeWord] = useState('');
  const [safeHint, setSafeHint] = useState('');
  const [showSafeWord, setShowSafeWord] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [wordError, setWordError] = useState('');

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [memberName, setMemberName] = useState('');
  const [memberRelation, setMemberRelation] = useState('Orang Tua');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberError, setMemberError] = useState('');

  const [history, setHistory] = useState<ScanHistoryItem[]>([]);

  useEffect(() => {
    queueMicrotask(() => {
      const cfg = getSafeWordConfig();
      setSafeWord(cfg.safeWord);
      setSafeHint(cfg.hint);
      setMembers(getFamilyMembers());
      setHistory(getScanHistory());
    });
  }, []);

  const handleSaveSafeWord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = safeWord.trim();
    if (cleaned.length < 3) {
      setWordError('Kata sandi rahasia minimal 3 karakter agar mudah diingat tetapi tidak mudah ditebak.');
      return;
    }
    setWordError('');
    setSafeWordConfig(cleaned, safeHint);
    window.dispatchEvent(new Event('perisai-vault-updated'));
    setSavedNotice('Kata sandi rahasia tersimpan hanya di perangkat ini.');
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const name = memberName.trim();
    const phone = memberPhone.trim();
    if (name.length < 2) {
      setMemberError('Nama anggota keluarga wajib diisi.');
      return;
    }
    if (phone.replace(/[^+\d]/g, '').length < 7) {
      setMemberError('Masukkan nomor telepon lama yang valid (minimal 7 angka).');
      return;
    }
    setMemberError('');
    const next: FamilyMember[] = [
      ...members,
      {
        id: `fam_${Date.now()}`,
        name,
        relation: memberRelation,
        trustedPhone: phone,
      },
    ];
    setMembers(next);
    saveFamilyMembers(next);
    window.dispatchEvent(new Event('perisai-vault-updated'));
    setMemberName('');
    setMemberPhone('');
  };

  const handleRemoveMember = (id: string) => {
    const next = members.filter((m) => m.id !== id);
    setMembers(next);
    saveFamilyMembers(next);
    window.dispatchEvent(new Event('perisai-vault-updated'));
  };

  return (
    <div className="space-y-6">
      <EmergencyGuideCard elderMode={elderMode} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveSafeWord}
          className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-teal-800 shrink-0" />
              <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-lg'}`}>
                Brankas Kata Sandi Rahasia Keluarga
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
              <Lock className="w-3.5 h-3.5" />
              Lokal Saja
            </span>
          </div>

          <p className={`text-slate-600 leading-relaxed ${elderMode ? 'text-base' : 'text-sm'}`}>
            Sepakati satu kata atau frasa rahasia bersama keluarga (misalnya nama hewan peliharaan pertama atau makanan favorit keluarga). Data ini hanya disimpan di peramban perangkat Anda dan tidak pernah dikirim ke cloud.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="vault-safe-word"
              className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}
            >
              Kata Sandi Rahasia (Safe Word)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="vault-safe-word"
                type={showSafeWord ? 'text' : 'password'}
                value={safeWord}
                onChange={(e) => {
                  setSafeWord(e.target.value);
                  if (wordError) setWordError('');
                }}
                placeholder="Contoh: Soto Ayam Garut"
                className={`flex-1 rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                  elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowSafeWord((p) => !p)}
                aria-label={showSafeWord ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
              >
                {showSafeWord ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {wordError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {wordError}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="vault-safe-hint"
              className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}
            >
              Petunjuk Pengingat (Opsional)
            </label>
            <input
              id="vault-safe-hint"
              type="text"
              value={safeHint}
              onChange={(e) => setSafeHint(e.target.value)}
              placeholder="Contoh: Makanan favorit saat kumpul Lebaran"
              className={`w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
              }`}
            />
          </div>

          {savedNotice && (
            <div role="status" className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <button
            type="submit"
            className={`w-full inline-flex items-center justify-center rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors cursor-pointer ${
              elderMode ? 'min-h-[54px] px-6 text-lg' : 'min-h-[48px] px-5 text-sm'
            }`}
          >
            Simpan Kata Sandi Lokal
          </button>
        </form>

        <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-teal-800 shrink-0" />
            <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-lg'}`}>
              Daftar Kontak &amp; Nomor Lama Terpercaya
            </h3>
          </div>

          <form onSubmit={handleAddMember} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={memberName}
                onChange={(e) => {
                  setMemberName(e.target.value);
                  if (memberError) setMemberError('');
                }}
                placeholder="Nama (mis. Ibu Siti)"
                aria-label="Nama anggota keluarga"
                className={`rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                  elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
                }`}
              />
              <select
                value={memberRelation}
                onChange={(e) => setMemberRelation(e.target.value)}
                aria-label="Hubungan keluarga"
                className={`rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                  elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
                }`}
              >
                <option value="Orang Tua">Orang Tua</option>
                <option value="Pasangan">Pasangan</option>
                <option value="Anak">Anak</option>
                <option value="Saudara">Saudara</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="tel"
                value={memberPhone}
                onChange={(e) => {
                  setMemberPhone(e.target.value);
                  if (memberError) setMemberError('');
                }}
                placeholder="Nomor Telepon Lama (mis. 08123456789)"
                aria-label="Nomor telepon lama terpercaya"
                className={`flex-1 rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                  elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
                }`}
              />
              <button
                type="submit"
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap ${
                  elderMode ? 'min-h-[52px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>
            </div>
            {memberError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {memberError}
              </p>
            )}
          </form>

          {members.length === 0 ? (
            <p className="text-sm text-slate-500 pt-2 border-t border-slate-200">
              Belum ada kontak keluarga tersimpan. Tambahkan nomor telepon lama orang tua atau anak agar bisa langsung dihubungi saat darurat.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 border-t border-slate-200">
              {members.map((m) => (
                <li key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className={`font-bold text-slate-900 ${elderMode ? 'text-lg' : 'text-sm'}`}>
                      {m.name} <span className="font-normal text-slate-500">· {m.relation}</span>
                    </p>
                    <p className="font-mono text-sm text-slate-700 tabular-nums">{m.trustedPhone}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`tel:${m.trustedPhone.replace(/[^+\d]/g, '')}`}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm font-semibold hover:bg-teal-100 whitespace-nowrap"
                    >
                      <PhoneCall className="w-4 h-4" />
                      <span>Telepon</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      aria-label={`Hapus kontak ${m.name}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
              Semua Riwayat Pemeriksaan Lokal ({history.length})
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {onSendEmail && (
                <button
                  type="button"
                  onClick={() => {
                    const hasDanger = history.some((h) => h.riskLevel === 'berbahaya');
                    const hasWarn = history.some((h) => h.riskLevel === 'waspada');
                    const riskLabel = hasDanger ? 'BERBAHAYA' : hasWarn ? 'WASPADA' : 'AMAN';
                    onSendEmail({
                      subject: `[CekAman] Ringkasan ${history.length} Pemeriksaan Terakhir`,
                      reportType: 'ringkasan',
                      riskLabel,
                      summary: `Ringkasan ${history.length} pemeriksaan pesan dan media yang tersimpan di perangkat ini.`,
                      findings: history
                        .slice(0, 10)
                        .map(
                          (item) =>
                            `[${item.riskLevel.toUpperCase()}] ${
                              item.source === 'pesan' ? 'Pesan' : 'Media'
                            }: ${item.summary}`
                        ),
                      recommendation:
                        'Simpan catatan ini sebagai arsip keluarga dan pastikan seluruh anggota memahami protokol 3 langkah.',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-teal-700 bg-white text-teal-800 text-sm font-semibold hover:bg-teal-50 cursor-pointer whitespace-nowrap"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Kirim Ringkasan ke Email</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearScanHistory();
                  setHistory([]);
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>Bersihkan Semua</span>
              </button>
            </div>
          </div>
          <ul className="divide-y divide-slate-200">
            {history.map((item) => (
              <li
                key={item.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className={`font-medium text-slate-900 truncate ${elderMode ? 'text-base' : 'text-sm'}`}>
                    {item.source === 'pesan' ? 'Pesan' : 'Media'} · {item.summary}
                  </p>
                  <p className="text-xs font-mono text-slate-500 tabular-nums">
                    {new Date(item.timestamp).toLocaleString('id-ID')}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold shrink-0 ${
                    item.riskLevel === 'berbahaya'
                      ? 'text-red-700'
                      : item.riskLevel === 'waspada'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {item.riskLevel === 'berbahaya'
                    ? 'Berbahaya'
                    : item.riskLevel === 'waspada'
                      ? 'Waspada'
                      : 'Aman'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
