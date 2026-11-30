'use client';

import React, { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, ExternalLink, Mail, Send, X } from 'lucide-react';
import { authorizeGmailSend, getAccessToken } from '@/lib/firebase';

export interface EmailReportPayload {
  subject: string;
  reportType: 'pesan' | 'media' | 'ringkasan';
  riskLabel: string;
  summary: string;
  findings: string[];
  recommendation: string;
}

interface SendEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  connectedEmail: string;
  payload: EmailReportPayload | null;
  elderMode: boolean;
  onTokenRefreshed?: (newToken: string, email: string) => void;
}

function buildPlainEmailBody(payload: EmailReportPayload, recipient: string): string {
  const findingsBlock =
    payload.findings.length > 0
      ? payload.findings.map((item, i) => `${i + 1}. ${item}`).join('\n')
      : 'Tidak ada anomali tambahan yang tercatat.';

  return [
    'CEKAMAN — LAPORAN HASIL PEMERIKSAAN KEAMANAN KELUARGA',
    `Status Risiko  : ${payload.riskLabel}`,
    `Email Tujuan   : ${recipient}`,
    '',
    'Ringkasan Pemeriksaan:',
    payload.summary,
    '',
    'Rincian Temuan:',
    findingsBlock,
    '',
    'Langkah Verifikasi Keluarga:',
    payload.recommendation,
  ].join('\n');
}

export const SendEmailModal: React.FC<SendEmailModalProps> = ({
  isOpen,
  onClose,
  connectedEmail,
  payload,
  elderMode,
  onTokenRefreshed,
}) => {
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsReauth, setNeedsReauth] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen || !payload) return null;

  const hasToken = Boolean(getAccessToken());
  const plainReportText = buildPlainEmailBody(payload, connectedEmail);
  const mailtoHref = `mailto:${encodeURIComponent(connectedEmail)}?subject=${encodeURIComponent(
    payload.subject
  )}&body=${encodeURIComponent(plainReportText)}`;

  const sendWithToken = async (token: string) => {
    const res = await fetch('/api/send-report', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recipientEmail: connectedEmail,
        ...payload,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      sentTo?: string;
      error?: string;
      code?: string;
    };

    if (!res.ok) {
      if (res.status === 401 || data.code === 'TOKEN_INVALID') {
        setNeedsReauth(true);
      }
      setErrorMsg(data.error || 'Gagal mengirim email hasil pemeriksaan.');
      return;
    }

    setSentTo(data.sentTo || connectedEmail);
  };

  const handleConfirmSend = async () => {
    setErrorMsg('');
    setNeedsReauth(false);
    setSending(true);

    try {
      let token = getAccessToken();

      if (!token) {
        const authRes = await authorizeGmailSend(connectedEmail);
        token = authRes.accessToken;
        onTokenRefreshed?.(token, authRes.user.email || connectedEmail);
      }

      await sendWithToken(token);
    } catch (err) {
      setNeedsReauth(true);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Izin pengiriman via Gmail belum tersedia. Anda tetap dapat mengirim lewat aplikasi email perangkat di bawah.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleReauthAndSend = async () => {
    setErrorMsg('');
    setSending(true);
    try {
      const res = await authorizeGmailSend(connectedEmail);
      onTokenRefreshed?.(res.accessToken, res.user.email || connectedEmail);
      setNeedsReauth(false);
      await sendWithToken(res.accessToken);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyambungkan ulang izin Gmail.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(`${payload.subject}\n\n${plainReportText}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('Gagal menyalin laporan ke papan klip.');
    }
  };

  const handleClose = () => {
    if (sending) return;
    setErrorMsg('');
    setNeedsReauth(false);
    setSentTo('');
    setCopied(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-email-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-teal-800 shrink-0" />
            <h3
              id="send-email-modal-title"
              className={`font-bold text-slate-900 ${elderMode ? 'text-xl' : 'text-lg'}`}
            >
              Konfirmasi Pengiriman Hasil ke Email
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup dialog konfirmasi email"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {sentTo ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 flex items-start gap-3 text-emerald-950">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className={`font-bold ${elderMode ? 'text-lg' : 'text-sm'}`}>
                  Hasil Pemeriksaan Berhasil Dikirim
                </p>
                <p className={elderMode ? 'text-base' : 'text-sm'}>
                  Ringkasan laporan telah dikirim melalui Gmail ke{' '}
                  <span className="font-mono font-semibold">{sentTo}</span>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className={`w-full rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors cursor-pointer ${
                elderMode ? 'min-h-[54px] text-lg' : 'min-h-[46px] text-sm'
              }`}
            >
              Tutup
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className={`text-slate-600 leading-relaxed ${elderMode ? 'text-base' : 'text-sm'}`}>
              {hasToken
                ? 'CekAman akan mengirimkan ringkasan hasil pemeriksaan berikut melalui akun Gmail Anda ke alamat email yang terhubung.'
                : 'Klik tombol konfirmasi di bawah untuk menyetujui izin pengiriman Gmail dan mengirim ringkasan pemeriksaan ke alamat email Anda.'}
            </p>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-sm">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-500 font-medium">Penerima:</span>
                <span className="font-mono font-semibold text-slate-900 break-all">
                  {connectedEmail}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-500 font-medium">Status Risiko:</span>
                <span className="font-bold text-slate-900">{payload.riskLabel}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 space-y-1">
                <p className="text-xs font-semibold text-slate-500">Subjek Email</p>
                <p className="font-semibold text-slate-900">{payload.subject}</p>
              </div>
              <div className="pt-1 space-y-1">
                <p className="text-xs font-semibold text-slate-500">Ringkasan Isi</p>
                <p className="text-slate-700 line-clamp-3 leading-relaxed">{payload.summary}</p>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-300 p-3.5 space-y-2.5 text-red-950"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm font-semibold">{errorMsg}</p>
                </div>
                {needsReauth && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleReauthAndSend}
                    className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    Coba Sambungkan Ulang Izin Gmail
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Kirim via Aplikasi Email</span>
              </a>

              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copied ? 'Laporan Tersalin' : 'Salin Laporan'}</span>
              </button>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={sending}
                onClick={handleClose}
                className={`inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer ${
                  elderMode ? 'min-h-[52px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'
                }`}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={handleConfirmSend}
                className={`inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap ${
                  elderMode ? 'min-h-[52px] px-6 text-base' : 'min-h-[44px] px-5 text-sm'
                }`}
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>
                  {sending
                    ? 'Mengirim Email...'
                    : hasToken
                      ? 'Konfirmasi & Kirim Email'
                      : 'Izinkan Gmail & Kirim'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
