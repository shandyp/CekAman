'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  FileWarning,
  Link2,
  Mail,
  RotateCcw,
  SearchCheck,
  Trash2,
} from 'lucide-react';
import {
  analyzeMessageAndLinks,
  type HighlightCategory,
  type MessageScanResult,
} from '@/lib/messageAnalyzer';
import {
  addScanHistory,
  clearScanHistory,
  getScanHistory,
  type ScanHistoryItem,
} from '@/lib/storage';
import { RiskBadgeBanner } from './RiskBadgeBanner';
import { EmergencyGuideCard } from './EmergencyGuideCard';
import type { EmailReportPayload } from './SendEmailModal';

interface MessageScannerTabProps {
  elderMode: boolean;
  onNavigateVault: () => void;
  onSendEmail?: (payload: EmailReportPayload) => void;
}

const SAMPLE_MESSAGES = [
  {
    label: 'Contoh: Darurat + APK',
    text: 'Halo Ma ini nomor baru aku, HP lama jatuh dan rusak. Tolong sekarang juga transfer dulu Rp 3.500.000 ke rekening BRI 034101045678502 a.n. Rudianto karena aku kecelakaan. Jangan bilang siapa-siapa dulu, ini surat-tilang.apk dan resi lengkapnya di https://cek-resi-jnt.xyz/surat-tilang.apk',
  },
  {
    label: 'Contoh: Link Tiruan Bank',
    text: 'PERINGATAN: Akun m-Banking BCA Anda akan diblokir dalam 1 jam karena pembaruan sistem. Segera verifikasi kode OTP dan PIN Anda melalui tautan resmi berikut: http://bit.ly/verif-mybca-sekarang',
  },
  {
    label: 'Contoh: Pesan Normal',
    text: 'Selamat sore Ibu, besok pagi saya mampir ke rumah bawa buah-buahan jam 9 ya. Nanti saya kabari lagi kalau sudah di jalan.',
  },
];

const HIGHLIGHT_STYLES: Record<HighlightCategory, string> = {
  file: 'bg-red-100 text-red-950 underline decoration-red-600 decoration-2 underline-offset-2 px-1 rounded',
  url: 'bg-red-100 text-red-950 underline decoration-red-600 decoration-2 underline-offset-2 px-1 rounded',
  urgency: 'bg-amber-100 text-amber-950 underline decoration-amber-600 decoration-2 underline-offset-2 px-1 rounded',
  impersonation: 'bg-amber-100 text-amber-950 underline decoration-amber-600 decoration-2 underline-offset-2 px-1 rounded',
  money: 'bg-slate-200 text-slate-950 underline decoration-slate-600 decoration-2 underline-offset-2 px-1 rounded',
};

export const MessageScannerTab: React.FC<MessageScannerTabProps> = ({
  elderMode,
  onNavigateVault,
  onSendEmail,
}) => {
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [result, setResult] = useState<MessageScanResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);

  useEffect(() => {
    queueMicrotask(() => {
      setHistory(getScanHistory().filter((item) => item.source === 'pesan'));
    });
  }, []);

  const handleAnalyze = () => {
    const trimmed = input.trim();
    if (trimmed.length < 4) {
      setInputError('Tempelkan isi pesan atau tautan yang ingin diperiksa terlebih dahulu.');
      return;
    }
    setInputError('');
    const scanResult = analyzeMessageAndLinks(trimmed);
    setResult(scanResult);
    setCopied(false);
    const updated = addScanHistory({
      source: 'pesan',
      summary: scanResult.summary,
      riskLevel: scanResult.riskLevel,
      findingsCount: scanResult.findings.length,
    });
    setHistory(updated.filter((item) => item.source === 'pesan'));
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setInput(clip);
        setInputError('');
      }
    } catch {
      setInputError('Izin tempel otomatis belum aktif di peramban. Silakan tempel manual (Ctrl+V / tekan tahan).');
    }
  };

  const handleCopyWarning = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.whatsappWarning);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = result.whatsappWarning;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handleReset = () => {
    setInput('');
    setInputError('');
    setResult(null);
    setCopied(false);
  };

  const handleClearHistory = () => {
    clearScanHistory();
    setHistory([]);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className={`font-bold text-slate-900 ${elderMode ? 'text-2xl' : 'text-xl'}`}>
              Pemindai Pesan &amp; Tautan Mencurigakan
            </h2>
            <p className={`text-slate-600 mt-1 ${elderMode ? 'text-lg' : 'text-sm'}`}>
              Tempel pesan WhatsApp, SMS, atau tautan yang meminta transfer maupun mengarahkan ke file .apk untuk diperiksa instan.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePaste}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              elderMode ? 'min-h-[52px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
            }`}
          >
            <ClipboardPaste className="w-4 h-4 shrink-0" />
            <span>Tempel Papan Klip</span>
          </button>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="message-scanner-input"
            className={`block font-semibold text-slate-800 ${elderMode ? 'text-lg' : 'text-sm'}`}
          >
            Isi Pesan atau Tautan
          </label>
          <textarea
            id="message-scanner-input"
            rows={elderMode ? 5 : 4}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (inputError) setInputError('');
            }}
            placeholder="Contoh: Halo Ma ini nomor baru aku, tolong transfer segera atau klik undangan.apk..."
            className={`w-full rounded-xl border bg-slate-50/70 p-4 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
              inputError ? 'border-red-400' : 'border-slate-300'
            } ${elderMode ? 'text-lg leading-relaxed' : 'text-base leading-relaxed'}`}
          />
          {inputError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {inputError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-slate-500 font-medium mr-1 ${elderMode ? 'text-base' : 'text-xs'}`}>
            Uji cepat:
          </span>
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setInput(sample.text);
                setInputError('');
              }}
              className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-medium hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap ${
                elderMode ? 'min-h-[46px] px-3.5 text-base' : 'min-h-[40px] px-3 text-xs'
              }`}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleAnalyze}
            className={`inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap ${
              elderMode ? 'min-h-[56px] px-7 text-lg' : 'min-h-[48px] px-6 text-sm'
            }`}
          >
            <SearchCheck className="w-5 h-5 shrink-0" />
            <span>Analisis Pesan</span>
          </button>

          {(input || result) && (
            <button
              type="button"
              onClick={handleReset}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap ${
                elderMode ? 'min-h-[56px] px-5 text-base' : 'min-h-[48px] px-4 text-sm'
              }`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>
      </section>

      {result && (
        <div className="space-y-6">
          <RiskBadgeBanner
            riskLevel={result.riskLevel}
            title={
              result.riskLevel === 'berbahaya'
                ? 'Indikasi Kuat Penipuan atau Tautan Berbahaya'
                : result.riskLevel === 'waspada'
                  ? 'Pesan Memuat Pola yang Perlu Diverifikasi'
                  : 'Tidak Ditemukan Pola Penipuan Umum'
            }
            subtitle={
              result.riskLevel === 'berbahaya'
                ? `Ditemukan ${result.findings.length} indikator ancaman berisiko tinggi dalam ${result.elapsedMs} md. Tahan transaksi dan hubungi nomor lama sekarang.`
                : result.riskLevel === 'waspada'
                  ? `Ditemukan ${result.findings.length} hal yang patut dicermati (${result.elapsedMs} md). Pastikan identitas pengirim lewat panggilan telepon nomor lama.`
                  : `Pemeriksaan selesai dalam ${result.elapsedMs} md. Tetap berhati-hati apabila pengirim meminta uang atau kode OTP.`
            }
            speechSummary={
              result.riskLevel === 'berbahaya'
                ? 'Peringatan berbahaya! Pesan ini menunjukkan indikasi kuat penipuan atau tautan aplikasi berbahaya. Jangan klik tautan, jangan transfer uang, dan telepon nomor lama keluarga untuk memastikan.'
                : result.riskLevel === 'waspada'
                  ? 'Status waspada. Pesan ini memuat pola yang perlu diperiksa ulang. Tanya kata sandi rahasia dan telepon nomor lama keluarga.'
                  : 'Status aman. Tidak ditemukan pola penipuan umum pada pesan ini, namun tetap waspada sebelum mengirim uang.'
            }
            elderMode={elderMode}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
              <div>
                <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
                  Sorotan Elemen Mencurigakan
                </h3>
                <p className={`text-slate-600 mt-1 ${elderMode ? 'text-base' : 'text-xs'}`}>
                  Bagian bergaris bawah menandai pola urgensi, klaim nomor baru, tautan tiruan, atau ekstensi file berbahaya.
                </p>
              </div>

              <div
                className={`rounded-xl bg-slate-50 border border-slate-200 p-4 leading-relaxed text-slate-900 break-words whitespace-pre-wrap ${
                  elderMode ? 'text-lg' : 'text-sm'
                }`}
              >
                {result.segments.map((seg, idx) =>
                  seg.category ? (
                    <mark key={idx} className={HIGHLIGHT_STYLES[seg.category]}>
                      {seg.text}
                    </mark>
                  ) : (
                    <React.Fragment key={idx}>{seg.text}</React.Fragment>
                  )
                )}
              </div>

              {result.findings.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <h4 className={`font-bold text-slate-900 ${elderMode ? 'text-lg' : 'text-sm'}`}>
                    Rincian Temuan ({result.findings.length})
                  </h4>
                  <ul className="divide-y divide-slate-200">
                    {result.findings.map((finding) => (
                      <li key={finding.id} className="py-3 first:pt-1 last:pb-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <FileWarning
                              className={`w-4 h-4 shrink-0 ${
                                finding.severity === 'tinggi' ? 'text-red-700' : 'text-amber-700'
                              }`}
                            />
                            <span className={elderMode ? 'text-lg' : 'text-sm'}>
                              {finding.title}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-xs font-semibold shrink-0 ${
                              finding.severity === 'tinggi' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {finding.severity === 'tinggi' ? 'Risiko Tinggi' : 'Perlu Cek'}
                          </span>
                        </div>
                        <p className={`text-slate-600 leading-relaxed ${elderMode ? 'text-base' : 'text-sm'}`}>
                          {finding.detail}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">
                          Terdeteksi: {finding.matchedTerms.join(' · ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.extractedUrls.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <h4 className={`font-bold text-slate-900 ${elderMode ? 'text-lg' : 'text-sm'}`}>
                    Pemeriksaan Tautan Ditemukan ({result.extractedUrls.length})
                  </h4>
                  <ul className="divide-y divide-slate-200">
                    {result.extractedUrls.map((u) => (
                      <li key={u.url} className="py-2.5 space-y-1">
                        <div className="flex items-center gap-2 font-mono text-xs sm:text-sm break-all">
                          <Link2 className={`w-4 h-4 shrink-0 ${u.suspicious ? 'text-red-700' : 'text-emerald-700'}`} />
                          <span className="font-semibold text-slate-900">{u.url}</span>
                        </div>
                        <p className={`text-slate-600 ${elderMode ? 'text-base' : 'text-xs'}`}>
                          {u.suspicious ? 'Mencurigakan' : 'Wajar'} · {u.reason}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
                  Draf Peringatan Grup Keluarga
                </h3>
                <p className={`text-slate-600 mt-1 ${elderMode ? 'text-base' : 'text-xs'}`}>
                  Salin teks ini lalu kirim ke grup WhatsApp keluarga agar orang tua atau kerabat lain tidak ikut tertipu.
                </p>
              </div>

              <pre
                className={`rounded-xl bg-slate-50 border border-slate-200 p-4 font-sans whitespace-pre-wrap text-slate-800 leading-relaxed ${
                  elderMode ? 'text-base' : 'text-sm'
                }`}
              >
                {result.whatsappWarning}
              </pre>

              <button
                type="button"
                onClick={handleCopyWarning}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors cursor-pointer ${
                  copied
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                } ${elderMode ? 'min-h-[56px] px-6 text-lg' : 'min-h-[48px] px-5 text-sm'}`}
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                <span>{copied ? 'Peringatan Tersalin ke Papan Klip' : 'Salin Peringatan ke WhatsApp'}</span>
              </button>

              {onSendEmail && (
                <button
                  type="button"
                  onClick={() => {
                    const riskLabel =
                      result.riskLevel === 'berbahaya'
                        ? 'BERBAHAYA'
                        : result.riskLevel === 'waspada'
                          ? 'WASPADA'
                          : 'AMAN';
                    onSendEmail({
                      subject: `[CekAman] Hasil Pemeriksaan Pesan — Status: ${riskLabel}`,
                      reportType: 'pesan',
                      riskLabel,
                      summary: `Pesan yang diperiksa: "${result.summary}"`,
                      findings:
                        result.findings.length > 0
                          ? result.findings.map((f) => `${f.title}: ${f.detail}`)
                          : ['Tidak ditemukan pola penipuan umum pada teks atau tautan.'],
                      recommendation:
                        result.riskLevel === 'aman'
                          ? 'Tetap pastikan identitas pengirim sebelum mengirim uang atau kode rahasia.'
                          : '1. Tahan transfer. 2. Tanya Kata Sandi Rahasia Keluarga. 3. Telepon nomor lama yang tersimpan.',
                    });
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border border-teal-700 bg-white text-teal-800 font-semibold hover:bg-teal-50 transition-colors cursor-pointer ${
                    elderMode ? 'min-h-[56px] px-6 text-lg' : 'min-h-[48px] px-5 text-sm'
                  }`}
                >
                  <Mail className="w-5 h-5 shrink-0" />
                  <span>Kirim Hasil ke Email</span>
                </button>
              )}
            </div>
          </div>

          <EmergencyGuideCard elderMode={elderMode} onNavigateVault={onNavigateVault} />
        </div>
      )}

      {history.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
                Riwayat Pemindaian Pesan (Lokal Perangkat)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Hanya tersimpan di peramban perangkat ini dan tidak dikirim ke server.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Riwayat</span>
            </button>
          </div>

          <ul className="divide-y divide-slate-200">
            {history.slice(0, 6).map((item) => (
              <li
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className={`font-medium text-slate-900 truncate ${elderMode ? 'text-base' : 'text-sm'}`}>
                    {item.summary}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {new Date(item.timestamp).toLocaleString('id-ID')} · {item.findingsCount} temuan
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
