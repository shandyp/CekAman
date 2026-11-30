'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileAudio2,
  FileImage,
  Mail,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  analyzeMediaFile,
  validateMediaFile,
  type AudioInspectionResult,
  type ImageInspectionResult,
  type MediaInspectionResult,
} from '@/lib/mediaAnalyzer';
import { addScanHistory, getScanHistory, type ScanHistoryItem } from '@/lib/storage';
import { RiskBadgeBanner } from './RiskBadgeBanner';
import { EmergencyGuideCard } from './EmergencyGuideCard';
import type { EmailReportPayload } from './SendEmailModal';

interface MediaInspectorTabProps {
  elderMode: boolean;
  onNavigateVault: () => void;
  onSendEmail?: (payload: EmailReportPayload) => void;
}

const SpectrogramCanvas: React.FC<{ audio: AudioInspectionResult }> = ({ audio }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);

    const grid = audio.spectrogramGrid;
    if (grid.length === 0) return;

    const cols = grid.length;
    const rows = grid[0].length;
    const cellW = width / cols;
    const cellH = height / rows;

    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const energy = grid[x][y]; // 0..1
        const drawY = height - (y + 1) * cellH;
        const r = Math.round(15 + energy * 225);
        const g = Math.round(118 * energy + (energy > 0.65 ? 90 : 20));
        const b = Math.round(110 + (1 - energy) * 60);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x * cellW, drawY, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
  }, [audio]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={200}
      aria-label="Spektrogram frekuensi audio"
      className="w-full h-44 rounded-xl border border-slate-200 bg-slate-900"
    />
  );
};

export const MediaInspectorTab: React.FC<MediaInspectorTabProps> = ({
  elderMode,
  onNavigateVault,
  onSendEmail,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{ title: string; message: string } | null>(null);
  const [result, setResult] = useState<MediaInspectionResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);

  useEffect(() => {
    queueMicrotask(() => {
      setHistory(getScanHistory().filter((item) => item.source === 'media'));
    });
  }, []);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setErrorBanner(null);
    setCopied(false);

    // Strictly validate format & 15 MB cap BEFORE processing or recording history
    const check = validateMediaFile(file);
    if (!check.valid) {
      setResult(null);
      setErrorBanner({
        title: check.errorTitle || 'File Ditolak',
        message: check.errorMessage || 'Format atau ukuran file tidak memenuhi syarat.',
      });
      return;
    }

    setIsProcessing(true);
    try {
      const inspection = await analyzeMediaFile(file);
      setResult(inspection);
      const updated = addScanHistory({
        source: 'media',
        summary: `${inspection.kind === 'image' ? 'Gambar' : 'Audio'}: ${inspection.fileName}`,
        riskLevel: inspection.riskLevel,
        findingsCount: inspection.indicators.filter((i) => i.severity !== 'info').length,
      });
      setHistory(updated.filter((item) => item.source === 'media'));
    } catch (err) {
      setResult(null);
      setErrorBanner({
        title: 'Gagal Memeriksa File Media',
        message:
          err instanceof Error
            ? err.message
            : 'Berkas media tidak dapat didekode oleh peramban.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyWarning = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.whatsappWarning);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5">
        <div>
          <h2 className={`font-bold text-slate-900 ${elderMode ? 'text-2xl' : 'text-xl'}`}>
            Pemeriksa Anomali Media (Gambar &amp; Suara)
          </h2>
          <p className={`text-slate-600 mt-1 ${elderMode ? 'text-lg' : 'text-sm'}`}>
            Membaca header biner, metadata suntingan, selisih kompresi bukti transfer, dan spektrum frekuensi suara langsung di memori peramban tanpa mengunggah file ke server.
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            handleFile(dropped);
          }}
          className={`rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
            dragActive
              ? 'border-teal-700 bg-teal-50/60'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            aria-label="Pilih file gambar atau audio untuk diperiksa"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              handleFile(selected);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="mx-auto max-w-md space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-teal-800">
              <Upload className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <p className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
                {isProcessing
                  ? 'Membaca header biner & spektrum di peramban...'
                  : 'Seret file ke sini atau pilih dari perangkat'}
              </p>
              <p className={`text-slate-600 ${elderMode ? 'text-base' : 'text-xs'}`}>
                Format Gambar: .jpg, .png, .webp · Format Audio: .mp3, .wav, .ogg · Maksimal 15 MB
              </p>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap ${
                elderMode ? 'min-h-[56px] px-7 text-lg' : 'min-h-[48px] px-6 text-sm'
              }`}
            >
              <span>{isProcessing ? 'Sedang Memeriksa...' : 'Pilih File Media'}</span>
            </button>
          </div>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-300 p-4 sm:p-5 flex items-start gap-3 text-red-950"
          >
            <AlertCircle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className={`font-bold ${elderMode ? 'text-lg' : 'text-sm'}`}>
                {errorBanner.title}
              </h3>
              <p className={elderMode ? 'text-base' : 'text-sm'}>{errorBanner.message}</p>
            </div>
          </div>
        )}
      </section>

      {result && (
        <div className="space-y-6">
          <RiskBadgeBanner
            riskLevel={result.riskLevel}
            title={
              result.riskLevel === 'berbahaya'
                ? 'Terdeteksi Indikasi Rekayasa atau Anomali Kuat'
                : result.riskLevel === 'waspada'
                  ? 'Media Memerlukan Verifikasi Tambahan'
                  : 'Struktur Biner & Sinyal Tampak Konsisten'
            }
            subtitle={
              result.kind === 'image'
                ? `Gambar ${result.fileName} (${result.width}×${result.height} px · ${formatBytes(result.fileSizeBytes)}) diperiksa lokal di memori peramban.`
                : `Audio ${result.fileName} (${result.durationSec} detik · ${(result.sampleRate / 1000).toFixed(1)} kHz) diperiksa lokal di memori peramban.`
            }
            elderMode={elderMode}
          />

          {result.kind === 'image' ? (
            <ImageResultPanel
              image={result}
              elderMode={elderMode}
              copied={copied}
              onCopy={handleCopyWarning}
              onSendEmail={onSendEmail}
              formatBytes={formatBytes}
            />
          ) : (
            <AudioResultPanel
              audio={result}
              elderMode={elderMode}
              copied={copied}
              onCopy={handleCopyWarning}
              onSendEmail={onSendEmail}
              formatBytes={formatBytes}
            />
          )}

          <EmergencyGuideCard elderMode={elderMode} onNavigateVault={onNavigateVault} />
        </div>
      )}

      {history.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-3">
          <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
            Riwayat Pemeriksaan Media (Lokal)
          </h3>
          <ul className="divide-y divide-slate-200">
            {history.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className={`font-medium text-slate-900 truncate ${elderMode ? 'text-base' : 'text-sm'}`}>
                    {item.summary}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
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

const ImageResultPanel: React.FC<{
  image: ImageInspectionResult;
  elderMode: boolean;
  copied: boolean;
  onCopy: () => void;
  onSendEmail?: (payload: EmailReportPayload) => void;
  formatBytes: (b: number) => string;
}> = ({ image, elderMode, copied, onCopy, onSendEmail, formatBytes }) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <FileImage className="w-5 h-5 text-teal-800" />
        <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
          Inspeksi Visual &amp; Peta Kompresi (ELA)
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-600">Pratinjau Gambar Unggahan</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.originalPreviewUrl}
            alt={`Pratinjau ${image.fileName}`}
            className="w-full h-48 object-contain rounded-xl border border-slate-200 bg-slate-50"
          />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-600">
            Error Level Analysis (Area Terang = Selisih Kompresi Tinggi)
          </p>
          {image.elaPreviewUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={image.elaPreviewUrl}
              alt="Peta Error Level Analysis"
              className="w-full h-48 object-contain rounded-xl border border-slate-200 bg-slate-950"
            />
          ) : (
            <div className="w-full h-48 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
              Peta ELA tidak tersedia
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 space-y-3">
        <h4 className={`font-bold text-slate-900 ${elderMode ? 'text-lg' : 'text-sm'}`}>
          Indikator Anomali ({image.indicators.length})
        </h4>
        <ul className="divide-y divide-slate-200">
          {image.indicators.map((ind, idx) => (
            <li key={idx} className="py-2.5 space-y-1">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <ShieldAlert
                  className={`w-4 h-4 shrink-0 ${
                    ind.severity === 'tinggi'
                      ? 'text-red-700'
                      : ind.severity === 'sedang'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                />
                <span className={elderMode ? 'text-lg' : 'text-sm'}>{ind.title}</span>
              </div>
              <p className={`text-slate-600 ${elderMode ? 'text-base' : 'text-sm'}`}>{ind.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>

    <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
      <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
        Metadata Biner &amp; Profil File
      </h3>

      <dl className="divide-y divide-slate-200 text-sm">
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Format Biner</dt>
          <dd className="font-mono font-semibold text-slate-900 text-right">{image.magicFormat}</dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Dimensi</dt>
          <dd className="font-mono tabular-nums font-semibold text-slate-900">
            {image.width} × {image.height} px
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Ukuran</dt>
          <dd className="font-mono tabular-nums font-semibold text-slate-900">
            {formatBytes(image.fileSizeBytes)}
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Metadata Kamera (EXIF)</dt>
          <dd className="font-semibold text-slate-900">
            {image.hasCameraExif ? 'Tersedia' : 'Tidak Ditemukan'}
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Selisih ELA (Rata / Puncak)</dt>
          <dd className="font-mono tabular-nums font-semibold text-slate-900">
            {image.elaMeanDiff} / {image.elaPeakRegionDiff}
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Jejak Editor / AI</dt>
          <dd className="font-semibold text-slate-900 text-right">
            {image.detectedSoftwareTags.length > 0
              ? image.detectedSoftwareTags.join(', ')
              : 'Tidak terdeteksi'}
          </dd>
        </div>
      </dl>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-slate-600">Header Biner (48 Byte Pertama)</p>
        <p className="rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs p-3 break-all leading-relaxed">
          {image.hexPreview}
        </p>
      </div>

      <button
        type="button"
        onClick={onCopy}
        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors cursor-pointer ${
          copied ? 'bg-emerald-700 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'
        } ${elderMode ? 'min-h-[56px] px-6 text-lg' : 'min-h-[48px] px-5 text-sm'}`}
      >
        {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
        <span>{copied ? 'Peringatan Tersalin' : 'Salin Peringatan ke Keluarga'}</span>
      </button>

      {onSendEmail && (
        <button
          type="button"
          onClick={() => {
            const riskLabel =
              image.riskLevel === 'berbahaya'
                ? 'BERBAHAYA'
                : image.riskLevel === 'waspada'
                  ? 'WASPADA'
                  : 'AMAN';
            onSendEmail({
              subject: `[CekAman] Hasil Pemeriksaan Gambar (${image.fileName}) — ${riskLabel}`,
              reportType: 'media',
              riskLabel,
              summary: `Gambar "${image.fileName}" (${image.width}x${image.height} px, ${formatBytes(image.fileSizeBytes)}, format ${image.magicFormat}).`,
              findings: image.indicators.map((ind) => `${ind.title}: ${ind.detail}`),
              recommendation:
                'Selalu cek saldo masuk langsung di aplikasi perbankan resmi sebelum mempercayai tangkapan layar bukti transfer.',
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
);

const AudioResultPanel: React.FC<{
  audio: AudioInspectionResult;
  elderMode: boolean;
  copied: boolean;
  onCopy: () => void;
  onSendEmail?: (payload: EmailReportPayload) => void;
  formatBytes: (b: number) => string;
}> = ({ audio, elderMode, copied, onCopy, onSendEmail, formatBytes }) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <FileAudio2 className="w-5 h-5 text-teal-800" />
        <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
          Profil Spektrum Frekuensi &amp; Gelombang Suara
        </h3>
      </div>

      <div className="space-y-3">
        <p className="text-xs font-semibold text-slate-600">
          Spektrogram FFT (Sumbu vertikal: rendah ke tinggi · Warna terang: energi kuat)
        </p>
        <SpectrogramCanvas audio={audio} />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-600">Amplop Amplitudo Gelombang</p>
        <div className="h-14 flex items-end gap-0.5 rounded-xl bg-slate-50 border border-slate-200 p-2">
          {audio.waveformBars.map((val, idx) => (
            <div
              key={idx}
              className="flex-1 rounded-sm bg-teal-700"
              style={{ height: `${Math.max(8, Math.round(val * 100))}%` }}
            />
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 space-y-3">
        <h4 className={`font-bold text-slate-900 ${elderMode ? 'text-lg' : 'text-sm'}`}>
          Indikator Anomali Audio ({audio.indicators.length})
        </h4>
        <ul className="divide-y divide-slate-200">
          {audio.indicators.map((ind, idx) => (
            <li key={idx} className="py-2.5 space-y-1">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <ShieldAlert
                  className={`w-4 h-4 shrink-0 ${
                    ind.severity === 'tinggi'
                      ? 'text-red-700'
                      : ind.severity === 'sedang'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                />
                <span className={elderMode ? 'text-lg' : 'text-sm'}>{ind.title}</span>
              </div>
              <p className={`text-slate-600 ${elderMode ? 'text-base' : 'text-sm'}`}>{ind.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>

    <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
      <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-base'}`}>
        Metadata Biner &amp; Pita Frekuensi
      </h3>

      <dl className="divide-y divide-slate-200 text-sm">
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Format Biner</dt>
          <dd className="font-mono font-semibold text-slate-900 text-right">{audio.magicFormat}</dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Durasi &amp; Kanal</dt>
          <dd className="font-mono tabular-nums font-semibold text-slate-900">
            {audio.durationSec} dtk · {audio.channels} ch
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Sample Rate / Ukuran</dt>
          <dd className="font-mono tabular-nums font-semibold text-slate-900">
            {(audio.sampleRate / 1000).toFixed(1)} kHz · {formatBytes(audio.fileSizeBytes)}
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Rasio Hening Total</dt>
          <dd className="font-mono tabular-nums font-semibold text-slate-900">
            {Math.round(audio.silenceRatio * 100)}%
          </dd>
        </div>
        <div className="py-2 flex justify-between gap-4">
          <dt className="text-slate-500">Jejak Encoder / Sintesis</dt>
          <dd className="font-semibold text-slate-900 text-right">
            {audio.detectedEncoderTags.length > 0
              ? audio.detectedEncoderTags.join(', ')
              : 'Tidak terdeteksi'}
          </dd>
        </div>
      </dl>

      <div className="space-y-2.5 pt-2 border-t border-slate-200">
        <p className="text-xs font-semibold text-slate-600">Sebaran Energi Pita Frekuensi</p>
        {[
          { label: 'Rendah (0–1 kHz)', value: audio.bandEnergy.low },
          { label: 'Vokal Inti (1–4 kHz)', value: audio.bandEnergy.speech },
          { label: 'Artikulasi (4–8 kHz)', value: audio.bandEnergy.presence },
          { label: 'Udara Tinggi (>8 kHz)', value: audio.bandEnergy.high },
        ].map((band) => (
          <div key={band.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-600">{band.label}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{band.value}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-teal-700" style={{ width: `${band.value}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-slate-600">Header Biner (48 Byte Pertama)</p>
        <p className="rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs p-3 break-all leading-relaxed">
          {audio.hexPreview}
        </p>
      </div>

      <button
        type="button"
        onClick={onCopy}
        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors cursor-pointer ${
          copied ? 'bg-emerald-700 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'
        } ${elderMode ? 'min-h-[56px] px-6 text-lg' : 'min-h-[48px] px-5 text-sm'}`}
      >
        {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
        <span>{copied ? 'Peringatan Tersalin' : 'Salin Peringatan ke Keluarga'}</span>
      </button>

      {onSendEmail && (
        <button
          type="button"
          onClick={() => {
            const riskLabel =
              audio.riskLevel === 'berbahaya'
                ? 'BERBAHAYA'
                : audio.riskLevel === 'waspada'
                  ? 'WASPADA'
                  : 'AMAN';
            onSendEmail({
              subject: `[CekAman] Hasil Pemeriksaan Audio (${audio.fileName}) — ${riskLabel}`,
              reportType: 'media',
              riskLabel,
              summary: `Audio "${audio.fileName}" (${audio.durationSec} detik, ${(audio.sampleRate / 1000).toFixed(1)} kHz, ${formatBytes(audio.fileSizeBytes)}).`,
              findings: audio.indicators.map((ind) => `${ind.title}: ${ind.detail}`),
              recommendation:
                'Suara yang mirip kerabat bisa ditiru oleh AI. Telepon langsung nomor lama dan tanyakan Kata Sandi Rahasia Keluarga.',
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
);
