import { NextRequest, NextResponse } from 'next/server';

interface SendReportBody {
  recipientEmail?: string;
  subject?: string;
  reportType?: 'pesan' | 'media' | 'ringkasan';
  riskLabel?: string;
  summary?: string;
  findings?: string[];
  recommendation?: string;
}

function sanitizeHeaderValue(value: string, maxLen: number): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeMimeSubject(subject: string): string {
  const clean = sanitizeHeaderValue(subject, 180);
  return `=?UTF-8?B?${Buffer.from(clean, 'utf-8').toString('base64')}?=`;
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json(
      { error: 'Token otorisasi Google tidak ditemukan. Silakan masuk ulang.' },
      { status: 401 }
    );
  }

  const accessToken = authHeader.slice(7).trim();
  if (!accessToken || accessToken.length > 4096) {
    return NextResponse.json(
      { error: 'Format token akses tidak valid.' },
      { status: 401 }
    );
  }

  let body: SendReportBody;
  try {
    body = (await req.json()) as SendReportBody;
  } catch {
    return NextResponse.json(
      { error: 'Permintaan tidak valid.' },
      { status: 400 }
    );
  }

  const subject = typeof body.subject === 'string' ? sanitizeHeaderValue(body.subject, 180) : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 2000) : '';
  const riskLabel =
    typeof body.riskLabel === 'string' ? sanitizeHeaderValue(body.riskLabel, 60) : 'Waspada';
  const recommendation =
    typeof body.recommendation === 'string'
      ? body.recommendation.trim().slice(0, 1500)
      : 'Tahan transaksi, tanyakan Kata Sandi Rahasia Keluarga, dan hubungi nomor telepon lama.';
  const findings = Array.isArray(body.findings)
    ? body.findings
        .filter((f): f is string => typeof f === 'string')
        .map((f) => f.trim().slice(0, 300))
        .slice(0, 12)
    : [];

  if (!subject || !summary) {
    return NextResponse.json(
      { error: 'Subjek dan ringkasan hasil pemeriksaan wajib diisi.' },
      { status: 400 }
    );
  }

  // Verify the OAuth token against Google UserInfo and enforce sending strictly to the connected email
  let verifiedEmail = '';
  try {
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });

    if (userInfoRes.status === 401) {
      return NextResponse.json(
        {
          error: 'Sesi izin Gmail sudah kedaluwarsa atau tidak valid. Silakan masuk ulang dengan Google.',
          code: 'TOKEN_INVALID',
        },
        { status: 401 }
      );
    }

    if (userInfoRes.ok) {
      const userInfo = (await userInfoRes.json()) as { email?: string; email_verified?: boolean };
      if (userInfo.email) {
        verifiedEmail = sanitizeHeaderValue(userInfo.email, 254);
      }
    }
  } catch {
    return NextResponse.json(
      { error: 'Gagal memverifikasi akun Google ke server otentikasi.' },
      { status: 502 }
    );
  }

  const fallbackEmail =
    typeof body.recipientEmail === 'string' ? sanitizeHeaderValue(body.recipientEmail, 254) : '';
  const targetEmail = verifiedEmail || fallbackEmail;

  if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    return NextResponse.json(
      { error: 'Alamat email akun Google yang terhubung tidak valid.' },
      { status: 400 }
    );
  }

  const timestamp = new Date().toLocaleString('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });

  const findingsBlock =
    findings.length > 0
      ? findings.map((item, i) => `${i + 1}. ${item}`).join('\n')
      : 'Tidak ada anomali tambahan yang tercatat.';

  const plainBody = [
    'CEKAMAN — LAPORAN HASIL PEMERIKSAAN KEAMANAN KELUARGA',
    '====================================================',
    `Waktu Pemeriksaan : ${timestamp} WIB`,
    `Status Risiko     : ${riskLabel}`,
    `Email Terhubung   : ${targetEmail}`,
    '',
    'Ringkasan Pemeriksaan:',
    summary,
    '',
    'Rincian Temuan:',
    findingsBlock,
    '',
    'Langkah Verifikasi Keluarga:',
    recommendation,
    '',
    '---',
    'Penafian: Skor dan temuan CekAman berfungsi sebagai indikator peringatan dini, bukan jaminan mutlak.',
    'Tetap lakukan verifikasi langsung melalui panggilan suara ke nomor lama keluarga.',
  ].join('\n');

  const rawMime = [
    `From: ${targetEmail}`,
    `To: ${targetEmail}`,
    `Subject: ${encodeMimeSubject(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    plainBody,
  ].join('\r\n');

  const raw = encodeBase64Url(rawMime);

  try {
    const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    const gmailData = (await gmailRes.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string; code?: number };
    };

    if (!gmailRes.ok) {
      const status = gmailRes.status === 401 || gmailRes.status === 403 ? 401 : 502;
      return NextResponse.json(
        {
          error:
            gmailData.error?.message ||
            'Gmail menolak pengiriman email. Pastikan izin pengiriman email telah disetujui.',
          code: status === 401 ? 'TOKEN_INVALID' : 'GMAIL_SEND_FAILED',
        },
        { status }
      );
    }

    return NextResponse.json({
      success: true,
      messageId: gmailData.id || null,
      sentTo: targetEmail,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan jaringan saat menghubungi layanan Gmail.' },
      { status: 502 }
    );
  }
}
