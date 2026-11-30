'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  PlusCircle,
  Radio,
  Search,
  ThumbsUp,
} from 'lucide-react';
import {
  db,
  handleFirestoreError,
  hasFirestoreDatabase,
  OperationType,
} from '@/lib/firebase';
import {
  getConfirmedReportIds,
  getOrCreateDeviceId,
  markReportConfirmedLocally,
} from '@/lib/storage';

interface CommunityRadarTabProps {
  elderMode: boolean;
}

type TargetType = 'rekening' | 'ewallet' | 'telepon';

const CATEGORIES = [
  'Kloning Suara AI',
  'File APK Berbahaya',
  'Bukti Transfer Palsu',
  'Link Phishing',
  'Penipuan Darurat Keluarga',
] as const;

type ScamCategory = (typeof CATEGORIES)[number];

interface ScamReport {
  id: string;
  targetNumber: string;
  targetType: TargetType;
  providerName: string;
  category: ScamCategory;
  description: string;
  confirmCount: number;
  status: 'active';
  reporterDeviceId: string;
  lastConfirmedByDevice: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const TARGET_NUMBER_REGEX = /^[a-zA-Z0-9+\-\s.@]+$/;

const INITIAL_SEED_REPORTS: Array<{
  id: string;
  seedDeviceId: string;
  targetNumber: string;
  targetType: TargetType;
  providerName: string;
  category: ScamCategory;
  description: string;
}> = [
  {
    id: 'seed_report_apk_bri',
    seedDeviceId: 'seed_device_perisai_01',
    targetNumber: '0852-9914-7721',
    targetType: 'telepon',
    providerName: 'WhatsApp',
    category: 'File APK Berbahaya',
    description:
      'Mengirim file undangan-pernikahan.apk sambil mendesak korban membuka dokumen segera.',
  },
  {
    id: 'seed_report_darurat_bca',
    seedDeviceId: 'seed_device_perisai_02',
    targetNumber: '5420-8819-3021',
    targetType: 'rekening',
    providerName: 'BCA',
    category: 'Penipuan Darurat Keluarga',
    description:
      'Mengaku anak memakai nomor baru setelah HP rusak dan meminta transfer darurat Rp 4 juta.',
  },
  {
    id: 'seed_report_voice_dana',
    seedDeviceId: 'seed_device_perisai_03',
    targetNumber: '0813-7740-1182',
    targetType: 'ewallet',
    providerName: 'DANA',
    category: 'Kloning Suara AI',
    description:
      'Mengirim voice note mirip suara kerabat yang terdengar terpotong-potong meminta talangan dana cepat.',
  },
];

export const CommunityRadarTab: React.FC<CommunityRadarTabProps> = ({ elderMode }) => {
  const [reports, setReports] = useState<ScamReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'semua' | ScamCategory>('semua');

  const [deviceId, setDeviceId] = useState('');
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmFeedback, setConfirmFeedback] = useState<{
    reportId: string;
    type: 'ok' | 'rejected';
    text: string;
  } | null>(null);

  // New report form state
  const [targetType, setTargetType] = useState<TargetType>('rekening');
  const [providerName, setProviderName] = useState('BCA');
  const [targetNumber, setTargetNumber] = useState('');
  const [category, setCategory] = useState<ScamCategory>('Penipuan Darurat Keluarga');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    targetNumber?: string;
    providerName?: string;
    description?: string;
    general?: string;
  }>({});

  const seededRef = useRef(false);

  useEffect(() => {
    queueMicrotask(() => {
      setDeviceId(getOrCreateDeviceId());
      setConfirmedIds(getConfirmedReportIds());
    });
  }, []);

  useEffect(() => {
    if (!hasFirestoreDatabase) {
      queueMicrotask(() => {
        setLoading(false);
        setFirestoreError(
          'Radar Komunitas cloud belum terhubung ke basis data Firestore pada konfigurasi Google OAuth saat ini.'
        );
      });
      return;
    }

    const reportsQuery = query(
      collection(db, 'scam_reports'),
      where('status', '==', 'active')
    );

    const unsubscribe = onSnapshot(
      reportsQuery,
      async (snapshot) => {
        if (snapshot.empty && !seededRef.current) {
          seededRef.current = true;
          try {
            const batch = writeBatch(db);
            for (const item of INITIAL_SEED_REPORTS) {
              const reportRef = doc(db, 'scam_reports', item.id);
              const confirmRef = doc(
                db,
                'scam_reports',
                item.id,
                'confirmations',
                item.seedDeviceId
              );
              batch.set(reportRef, {
                targetNumber: item.targetNumber,
                targetType: item.targetType,
                providerName: item.providerName,
                category: item.category,
                description: item.description,
                confirmCount: 1,
                status: 'active',
                reporterDeviceId: item.seedDeviceId,
                lastConfirmedByDevice: item.seedDeviceId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              batch.set(confirmRef, {
                deviceId: item.seedDeviceId,
                reportId: item.id,
                createdAt: serverTimestamp(),
              });
            }
            await batch.commit();
          } catch (seedErr) {
            console.warn('Seed awal radar dilewati:', seedErr);
          }
        }

        const loaded: ScamReport[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            targetNumber: String(data.targetNumber || ''),
            targetType: (data.targetType as TargetType) || 'telepon',
            providerName: String(data.providerName || ''),
            category: (data.category as ScamCategory) || 'Penipuan Darurat Keluarga',
            description: String(data.description || ''),
            confirmCount: typeof data.confirmCount === 'number' ? data.confirmCount : 1,
            status: 'active',
            reporterDeviceId: String(data.reporterDeviceId || ''),
            lastConfirmedByDevice: String(data.lastConfirmedByDevice || ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });

        loaded.sort((a, b) => {
          const ta = a.updatedAt?.toMillis?.() ?? 0;
          const tb = b.updatedAt?.toMillis?.() ?? 0;
          return tb - ta;
        });

        setReports(loaded);
        setLoading(false);
        setFirestoreError(null);
      },
      (err) => {
        setLoading(false);
        setFirestoreError('Tidak dapat terhubung ke Radar Komunitas saat ini.');
        try {
          handleFirestoreError(err, OperationType.LIST, 'scam_reports');
        } catch {
          // Logged by handleFirestoreError; keep UI resilient
        }
      }
    );

    return () => unsubscribe();
  }, []);

  const filteredReports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return reports.filter((r) => {
      if (categoryFilter !== 'semua' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.targetNumber.toLowerCase().includes(q) ||
        r.providerName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [reports, searchTerm, categoryFilter]);

  const handleConfirmReport = async (report: ScamReport) => {
    const currentDeviceId = deviceId || getOrCreateDeviceId();

    // Prevent concurrent or duplicate confirmations from same device
    if (confirmingId === report.id) return;

    if (
      confirmedIds.includes(report.id) ||
      report.reporterDeviceId === currentDeviceId ||
      report.lastConfirmedByDevice === currentDeviceId
    ) {
      setConfirmFeedback({
        reportId: report.id,
        type: 'rejected',
        text: 'Konfirmasi ditolak: setiap perangkat hanya dapat menekan "Saya Juga Menerima Ini" 1 kali pada laporan yang sama.',
      });
      return;
    }

    setConfirmingId(report.id);
    setConfirmFeedback(null);

    try {
      const confirmRef = doc(db, 'scam_reports', report.id, 'confirmations', currentDeviceId);
      const existingConfirm = await getDoc(confirmRef);
      if (existingConfirm.exists()) {
        const updatedLocal = markReportConfirmedLocally(report.id);
        setConfirmedIds(updatedLocal);
        setConfirmFeedback({
          reportId: report.id,
          type: 'rejected',
          text: 'Konfirmasi ditolak: perangkat ini sudah tercatat mengonfirmasi laporan tersebut.',
        });
        return;
      }

      const reportRef = doc(db, 'scam_reports', report.id);
      const batch = writeBatch(db);
      batch.set(confirmRef, {
        deviceId: currentDeviceId,
        reportId: report.id,
        createdAt: serverTimestamp(),
      });
      batch.update(reportRef, {
        confirmCount: increment(1),
        lastConfirmedByDevice: currentDeviceId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const updatedLocal = markReportConfirmedLocally(report.id);
      setConfirmedIds(updatedLocal);
      setConfirmFeedback({
        reportId: report.id,
        type: 'ok',
        text: 'Konfirmasi Anda ditambahkan ke Radar Komunitas.',
      });
    } catch (err) {
      const updatedLocal = markReportConfirmedLocally(report.id);
      setConfirmedIds(updatedLocal);
      setConfirmFeedback({
        reportId: report.id,
        type: 'rejected',
        text: 'Konfirmasi tidak dapat ditambahkan ulang dari perangkat yang sama.',
      });
      try {
        handleFirestoreError(err, OperationType.UPDATE, `scam_reports/${report.id}`);
      } catch {
        // Logged structured error
      }
    } finally {
      setConfirmingId(null);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitSuccess('');

    const cleanTarget = targetNumber.trim();
    const cleanProvider = providerName.trim();
    const cleanDesc = description.trim();
    const nextErrors: typeof fieldErrors = {};

    if (cleanTarget.length < 4 || cleanTarget.length > 64) {
      nextErrors.targetNumber =
        'Nomor rekening, dompet digital, atau telepon wajib diisi (minimal 4 karakter).';
    } else if (!TARGET_NUMBER_REGEX.test(cleanTarget)) {
      nextErrors.targetNumber =
        'Gunakan hanya huruf, angka, spasi, +, -, titik, atau @ pada kolom nomor target.';
    }

    if (cleanProvider.length < 2 || cleanProvider.length > 40) {
      nextErrors.providerName = 'Nama bank, e-wallet, atau operator wajib diisi (2–40 karakter).';
    }

    if (cleanDesc.length < 10) {
      nextErrors.description =
        'Ringkasan kronologi wajib diisi minimal 10 karakter agar warga lain memahami modusnya.';
    } else if (cleanDesc.length > 500) {
      nextErrors.description = 'Ringkasan kronologi maksimal 500 karakter.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    if (!hasFirestoreDatabase) {
      setFieldErrors({
        general:
          'Basis data Firestore belum terhubung pada konfigurasi OAuth saat ini sehingga laporan baru belum dapat disimpan ke cloud.',
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const currentDeviceId = deviceId || getOrCreateDeviceId();
    const newReportId = `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const reportRef = doc(db, 'scam_reports', newReportId);
      const confirmRef = doc(db, 'scam_reports', newReportId, 'confirmations', currentDeviceId);
      const batch = writeBatch(db);

      batch.set(reportRef, {
        targetNumber: cleanTarget,
        targetType,
        providerName: cleanProvider,
        category,
        description: cleanDesc,
        confirmCount: 1,
        status: 'active',
        reporterDeviceId: currentDeviceId,
        lastConfirmedByDevice: currentDeviceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(confirmRef, {
        deviceId: currentDeviceId,
        reportId: newReportId,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      const updatedLocal = markReportConfirmedLocally(newReportId);
      setConfirmedIds(updatedLocal);
      setTargetNumber('');
      setDescription('');
      setSubmitSuccess('Laporan berhasil disimpan ke Radar Komunitas secara real-time.');
    } catch (err) {
      setFieldErrors({
        general: 'Gagal menyimpan laporan ke cloud. Periksa koneksi internet Anda lalu coba lagi.',
      });
      try {
        handleFirestoreError(err, OperationType.CREATE, `scam_reports/${newReportId}`);
      } catch {
        // Logged structured error
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5">
        <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Radio className="w-5 h-5 text-teal-800 shrink-0" />
              <h2 className={`font-bold text-slate-900 ${elderMode ? 'text-2xl' : 'text-xl'}`}>
                Radar Komunitas Real-Time
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {reports.length} laporan aktif
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nomor rekening, dompet digital, atau nomor HP..."
              aria-label="Cari nomor rekening atau telepon terlapor"
              className={`w-full rounded-xl border border-slate-300 bg-slate-50/70 pl-10 pr-4 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('semua')}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === 'semua'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Semua Modus
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {firestoreError && (
            <div role="alert" className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950">
              {firestoreError}
            </div>
          )}

          {loading ? (
            <div className="space-y-3 pt-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-t border-slate-200">
              <p className={`font-semibold text-slate-800 ${elderMode ? 'text-lg' : 'text-sm'}`}>
                Tidak ada laporan yang cocok dengan pencarian Anda.
              </p>
              <p className="text-xs text-slate-500">
                Tetap waspada dan gunakan formulir di samping jika Anda menerima nomor penipuan baru.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 border-t border-slate-200 mt-2">
              {filteredReports.map((report) => {
                const alreadyConfirmed =
                  confirmedIds.includes(report.id) ||
                  (!!deviceId &&
                    (report.reporterDeviceId === deviceId ||
                      report.lastConfirmedByDevice === deviceId));
                const feedbackForThis =
                  confirmFeedback?.reportId === report.id ? confirmFeedback : null;

                return (
                  <li key={report.id} className="py-6 sm:py-7 first:pt-5 last:pb-2 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-6">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] font-medium text-slate-500">
                          <span>
                            {report.targetType === 'rekening'
                              ? 'Rekening Bank'
                              : report.targetType === 'ewallet'
                                ? 'Dompet Digital'
                                : 'Nomor Telepon'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-700">{report.providerName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{report.category}</span>
                        </div>
                        <p
                          className={`font-mono font-bold text-slate-900 tracking-tight tabular-nums ${
                            elderMode ? 'text-lg' : 'text-sm sm:text-base'
                          }`}
                        >
                          {report.targetNumber}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-2 sm:gap-1 shrink-0 pt-0.5">
                        <p
                          className={`font-mono tabular-nums font-bold text-red-700 whitespace-nowrap ${
                            elderMode ? 'text-sm' : 'text-xs'
                          }`}
                        >
                          {report.confirmCount} konfirmasi warga
                        </p>
                        <p
                          className={`text-slate-500 font-mono tabular-nums whitespace-nowrap ${
                            elderMode ? 'text-xs' : 'text-[11px]'
                          }`}
                        >
                          {report.updatedAt?.toDate
                            ? report.updatedAt.toDate().toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Baru saja'}
                        </p>
                      </div>
                    </div>

                    <p
                      className={`text-slate-700 leading-relaxed max-w-2xl ${
                        elderMode ? 'text-lg' : 'text-[15px]'
                      }`}
                    >
                      {report.description}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleConfirmReport(report)}
                        disabled={confirmingId === report.id}
                        aria-pressed={alreadyConfirmed}
                        className={`inline-flex items-center justify-center gap-2 rounded-xl border font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          alreadyConfirmed
                            ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                            : 'bg-white border-teal-700 text-teal-800 hover:bg-teal-50'
                        } ${elderMode ? 'min-h-[52px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'}`}
                      >
                        <ThumbsUp className="w-4 h-4 shrink-0" />
                        <span>
                          {confirmingId === report.id
                            ? 'Menyimpan...'
                            : alreadyConfirmed
                              ? 'Saya Juga Menerima Ini (Tercatat)'
                              : 'Saya Juga Menerima Ini'}
                        </span>
                      </button>
                    </div>

                    {feedbackForThis && (
                      <p
                        role={feedbackForThis.type === 'rejected' ? 'alert' : 'status'}
                        className={`text-xs sm:text-sm font-semibold ${
                          feedbackForThis.type === 'rejected' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {feedbackForThis.text}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="lg:col-span-5">
        <form
          onSubmit={handleSubmitReport}
          noValidate
          className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <PlusCircle className="w-5 h-5 text-teal-800 shrink-0" />
            <h3 className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-lg'}`}>
              Laporkan Nomor Penipu
            </h3>
          </div>
          <p className={`text-slate-600 ${elderMode ? 'text-base' : 'text-xs'}`}>
            Laporan Anda akan langsung tampil real-time untuk memperingatkan keluarga lain. Jangan masukkan kata sandi rahasia pribadi Anda di sini.
          </p>

          <div className="space-y-1.5">
            <span className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}>
              Jenis Target
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'rekening', label: 'Rekening', defaultProvider: 'BCA' },
                  { id: 'ewallet', label: 'Dompet Digital', defaultProvider: 'DANA' },
                  { id: 'telepon', label: 'No. Telepon', defaultProvider: 'WhatsApp' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTargetType(item.id);
                    setProviderName(item.defaultProvider);
                  }}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    targetType === item.id
                      ? 'bg-teal-700 border-teal-700 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="radar-provider"
              className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}
            >
              Bank / Dompet Digital / Platform *
            </label>
            <input
              id="radar-provider"
              type="text"
              value={providerName}
              onChange={(e) => {
                setProviderName(e.target.value);
                if (fieldErrors.providerName) {
                  setFieldErrors((prev) => ({ ...prev, providerName: undefined }));
                }
              }}
              placeholder="Misal: BCA, BRI, DANA, WhatsApp"
              className={`w-full rounded-xl border px-3.5 text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                fieldErrors.providerName ? 'border-red-500' : 'border-slate-300'
              } ${elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'}`}
            />
            {fieldErrors.providerName && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {fieldErrors.providerName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="radar-target-number"
              className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}
            >
              Nomor Rekening / Dompet Digital / Telepon *
            </label>
            <input
              id="radar-target-number"
              type="text"
              value={targetNumber}
              onChange={(e) => {
                setTargetNumber(e.target.value);
                if (fieldErrors.targetNumber) {
                  setFieldErrors((prev) => ({ ...prev, targetNumber: undefined }));
                }
              }}
              placeholder="Contoh: 0812-3456-7890 atau 5420-8819-3021"
              className={`w-full rounded-xl border px-3.5 font-mono text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                fieldErrors.targetNumber ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
              } ${elderMode ? 'min-h-[52px] text-base placeholder:text-sm' : 'min-h-[44px] text-xs placeholder:text-xs'}`}
            />
            {fieldErrors.targetNumber && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {fieldErrors.targetNumber}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="radar-category"
              className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}
            >
              Kategori Modus Penipuan *
            </label>
            <select
              id="radar-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ScamCategory)}
              className={`w-full rounded-xl border border-slate-300 px-3.5 text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                elderMode ? 'min-h-[52px] text-lg' : 'min-h-[44px] text-sm'
              }`}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="radar-description"
                className={`block font-semibold text-slate-800 ${elderMode ? 'text-base' : 'text-xs'}`}
              >
                Ringkasan Kronologi (Min. 10 Karakter) *
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {description.trim().length}/500
              </span>
            </div>
            <textarea
              id="radar-description"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              placeholder="Jelaskan singkat cara pelaku menghubungi dan modus penipuannya..."
              className={`w-full rounded-xl border p-3.5 text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                fieldErrors.description ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
              } ${elderMode ? 'text-lg' : 'text-sm'}`}
            />
            {fieldErrors.description && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {fieldErrors.description}
              </p>
            )}
          </div>

          {fieldErrors.general && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-300 p-3 flex items-start gap-2 text-xs font-semibold text-red-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{fieldErrors.general}</span>
            </div>
          )}

          {submitSuccess && (
            <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 flex items-start gap-2 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer ${
              elderMode ? 'min-h-[56px] px-6 text-lg' : 'min-h-[48px] px-5 text-sm'
            }`}
          >
            <span>{submitting ? 'Mengirim Laporan...' : 'Kirim Laporan ke Radar'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
