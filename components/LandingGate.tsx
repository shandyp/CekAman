'use client';

import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileSearch,
  KeyRound,
  Lock,
  Mail,
  MessageSquareWarning,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface LandingGateProps {
  onLogin: () => void;
  isLoggingIn: boolean;
  authError: string;
  reauthEmail?: string | null;
}

export const LandingGate: React.FC<LandingGateProps> = ({
  onLogin,
  isLoggingIn,
  authError,
  reauthEmail,
}) => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CekAman
          </a>

          <nav aria-label="Navigasi halaman depan" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#fitur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Fitur
            </a>
            <a href="#cara-kerja" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Cara Kerja
            </a>
            <a href="#privasi" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Privasi
            </a>
            <a href="#tentang" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Tentang
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={isLoggingIn}
              onClick={onLogin}
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isLoggingIn ? 'Menghubungkan...' : 'Masuk Google'}
            </button>
          </div>
        </div>
      </header>

      <main id="beranda" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-xs sm:text-sm font-semibold text-teal-800">
                Verifikasi Anti-Penipuan Keluarga · Terhubung dengan Gmail Anda
              </p>

              <h1
                className="font-bold tracking-tight text-slate-900 text-balance leading-[1.12]"
                style={{ fontSize: 'clamp(2.125rem, 4vw, 3.25rem)' }}
              >
                Periksa Pesan, Suara, dan Rekening Sebelum Keluarga Jadi Korban
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                CekAman membantu Anda mendeteksi tautan <span className="font-mono font-semibold text-slate-800">.apk</span> berbahaya, bukti transfer suntingan, kloning suara AI, serta mengirim laporan hasil pemeriksaan langsung ke alamat Gmail yang Anda sambungkan.
              </p>

              {reauthEmail && (
                <div
                  role="status"
                  className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm text-amber-950"
                >
                  Sesi akun <span className="font-mono font-semibold">{reauthEmail}</span> memerlukan verifikasi ulang Google agar fitur pengiriman hasil ke email tetap aktif.
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-300 p-4 flex items-start gap-3 text-sm text-red-950"
                >
                  <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {/* Official Google Sign-In Button Pattern */}
                <button
                  type="button"
                  disabled={isLoggingIn}
                  onClick={onLogin}
                  className="gsi-material-button"
                  aria-label="Sign in with Google"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isLoggingIn ? 'Menghubungkan ke Google...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>

                <PWAInstallButton />
              </div>

              <p className="text-xs sm:text-sm text-slate-500">
                Masuk dengan akun Google diperlukan untuk membuka ruang kerja CekAman dan menyambungkan pengiriman laporan ke Gmail Anda.
              </p>
            </div>

            {/* Right Column: Structured Functional Overview Panel */}
            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <span className="text-xs font-semibold tracking-wide text-teal-800 uppercase">
                      Pratinjau Laporan Email
                    </span>
                    <Mail className="w-4 h-4 text-teal-800 shrink-0" />
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1">
                    <p className="text-xs font-medium text-slate-500">
                      Contoh subjek ke Gmail Anda
                    </p>
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      [CekAman] Hasil Pemeriksaan — Status: Berbahaya
                    </p>
                  </div>

                  <dl className="divide-y divide-slate-100 text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-xs sm:text-sm text-slate-500">Temuan Utama</dt>
                      <dd className="text-xs sm:text-sm font-semibold text-red-700 text-right whitespace-nowrap">
                        File .apk &amp; Urgensi
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-xs sm:text-sm text-slate-500">Pemrosesan Media</dt>
                      <dd className="text-xs sm:text-sm font-semibold text-slate-900 text-right whitespace-nowrap">
                        Lokal di Peramban
                      </dd>
                    </div>
                    <div className="pt-2.5 flex items-center justify-between gap-4">
                      <dt className="text-xs sm:text-sm text-slate-500">Pengiriman Email</dt>
                      <dd className="text-xs sm:text-sm font-semibold text-teal-800 text-right whitespace-nowrap">
                        Dengan Konfirmasi
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-800">
                    Protokol 3 Langkah Keluarga
                  </p>
                  <ol className="grid grid-cols-1 gap-1.5 text-xs sm:text-sm text-slate-600">
                    <li className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums shrink-0">
                        01
                      </span>
                      <span>Tahan semua transfer dana</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums shrink-0">
                        02
                      </span>
                      <span>Tanyakan Kata Sandi Rahasia</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums shrink-0">
                        03
                      </span>
                      <span>Telepon langsung nomor lama</span>
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Proof Strip */}
        <section id="privasi" className="border-y border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">&lt; 3 detik</p>
              <p className="text-sm text-slate-600">
                Pemeriksaan pesan urgensi palsu dan tautan tiruan langsung di peramban.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">15 MB maks.</p>
              <p className="text-sm text-slate-600">
                Inspeksi biner, Error Level Analysis gambar, dan spektrogram audio tanpa unggahan server.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">100% lokal</p>
              <p className="text-sm text-slate-600">
                Kata sandi rahasia keluarga dan kontak terpercaya hanya tersimpan di perangkat Anda.
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="fitur" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Empat Lapis Perlindungan dalam Satu Aplikasi
            </h2>
            <p className="text-base text-slate-600">
              Dirancang untuk pelindung keluarga dan mudah dibaca oleh orang tua melalui Mode Lansia.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-slate-900">
                  01. Pemindai Pesan &amp; Tautan Berbahaya
                </h3>
                <MessageSquareWarning className="w-5 h-5 text-teal-800 shrink-0" />
              </div>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Mendeteksi pola kalimat darurat palsu, klaim nomor baru karena HP hilang, tautan pemendek tersembunyi, domain bank tiruan, serta ekstensi file aplikasi berbahaya seperti <span className="font-mono font-semibold text-slate-800">.apk</span> lengkap dengan draf peringatan WhatsApp keluarga.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-slate-900">
                  02. Pemeriksa Anomali Media
                </h3>
                <FileSearch className="w-5 h-5 text-teal-800 shrink-0" />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Membaca header biner, jejak suntingan gambar bukti transfer, dan profil spektrum FFT rekaman suara langsung di memori peramban.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-slate-900">
                  03. Radar Komunitas Real-Time
                </h3>
                <Radio className="w-5 h-5 text-teal-800 shrink-0" />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Cari dan laporkan nomor rekening, dompet digital, atau telepon penipu dengan batas satu konfirmasi per perangkat.
              </p>
            </div>

            <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-slate-900">
                  04. Kirim Hasil Tes ke Gmail &amp; Brankas Sandi Keluarga
                </h3>
                <Mail className="w-5 h-5 text-teal-800 shrink-0" />
              </div>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Setelah masuk dengan Google, Anda dapat mengirimkan ringkasan hasil pemeriksaan pesan maupun media langsung ke alamat Gmail Anda sebagai arsip bukti, sembari menyimpan Kata Sandi Rahasia Keluarga secara lokal.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="cara-kerja" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  Cara Kerja CekAman
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Tiga langkah praktis dari verifikasi masuk hingga pengiriman hasil pemeriksaan ke email Anda.
                </p>
              </div>
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={onLogin}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Masuk dengan Google</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-teal-800 font-semibold text-sm">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>01. Masuk Lewat Google</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Sambungkan akun Google Anda untuk mengakses alat pemeriksaan dan mengaktifkan pengiriman laporan hasil tes ke Gmail.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-teal-800 font-semibold text-sm">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>02. Jalankan Pemeriksaan</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tempel pesan mencurigakan, periksa file audio/gambar, atau cek nomor rekening di Radar Komunitas sebelum mengirim dana.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-teal-800 font-semibold text-sm">
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>03. Simpan &amp; Kirim Hasil Tes</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tekan tombol kirim ke email pada hasil tes, konfirmasi alamat tujuan, dan salin peringatan ke grup WhatsApp keluarga.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer id="tentang" className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-bold text-slate-800 text-sm">CekAman</p>
            <p>
              Perlindungan keluarga terhadap penipuan digital, tautan .apk, dan rekayasa media.
            </p>
          </div>
          <p>
            Skor deteksi berfungsi sebagai indikator peringatan dini, bukan jaminan mutlak.
          </p>
        </div>
      </footer>
    </div>
  );
};
