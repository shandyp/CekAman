'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Send, X } from 'lucide-react';
import { getAccessToken, googleSignIn } from '@/lib/firebase';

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

  if (!isOpen || !payload) return null;

  const handleConfirmSend = async () => {
    setErrorMsg('');
    setNeedsReauth(false);
    let token = getAccessToken();

    if (!token) {
      setNeedsReauth(true);
      setErrorMsg('Sesi otorisasi Gmail perlu diperbarui sebelum mengirim email.');
      return;
    }

    setSending(true);
    try {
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
    } catch {
      setErrorMsg('Koneksi terganggu saat mengirim email. Silakan coba lagi.');
    } finally {
      setSending(false);
    }
  };

  const handleReauthAndSend = async () => {
    setErrorMsg('');
    try {
      const res = await googleSignIn();
      onTokenRefreshed?.(res.accessToken, res.user.email || connectedEmail);
      setNeedsReauth(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyambungkan ulang akun Google.'
      );
    }
  };

  const handleClose = () => {
    if (sending) return;
    setErrorMsg('');
    setNeedsReauth(false);
    setSentTo('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-email-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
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
              CekAman akan mengirimkan ringkasan hasil pemeriksaan berikut melalui akun Gmail Anda ke alamat email yang terhubung.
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
                className="rounded-xl bg-red-50 border border-red-300 p-3.5 space-y-2 text-red-950"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm font-semibold">{errorMsg}</p>
                </div>
                {needsReauth && (
                  <button
                    type="button"
                    onClick={handleReauthAndSend}
                    className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    Sambungkan Ulang Google
                  </button>
                )}
              </div>
            )}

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
                <span>{sending ? 'Mengirim Email...' : 'Konfirmasi & Kirim Email'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
