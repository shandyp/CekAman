import type { RiskLevel } from './storage';

export type HighlightCategory = 'file' | 'url' | 'urgency' | 'impersonation' | 'money';

export interface TextSegment {
  text: string;
  category?: HighlightCategory;
}

export interface ScanFinding {
  id: string;
  category: HighlightCategory;
  severity: 'tinggi' | 'sedang';
  title: string;
  detail: string;
  matchedTerms: string[];
}

export interface MessageScanResult {
  riskLevel: RiskLevel;
  findings: ScanFinding[];
  segments: TextSegment[];
  extractedUrls: { url: string; hostname: string; suspicious: boolean; reason: string }[];
  whatsappWarning: string;
  elapsedMs: number;
  summary: string;
}

interface PatternRule {
  id: string;
  category: HighlightCategory;
  severity: 'tinggi' | 'sedang';
  title: string;
  detail: string;
  regex: RegExp;
}

const PATTERN_RULES: PatternRule[] = [
  {
    id: 'dangerous_file',
    category: 'file',
    severity: 'tinggi',
    title: 'Lampiran atau Tautan File Aplikasi Berbahaya (.apk / .exe)',
    detail:
      'File instalasi Android (.apk) atau program (.exe) yang dikirim lewat pesan sering menyembunyikan malware pencuri SMS OTP dan akses m-banking.',
    regex: /\b[\w\-.\/]+\.(apk|exe|bat|scr|msi|vbs)\b|\.(apk|exe|bat|scr|msi)\b/gi,
  },
  {
    id: 'impersonation',
    category: 'impersonation',
    severity: 'tinggi',
    title: 'Klaim Nomor Baru atau Penyamaran Keluarga',
    detail:
      'Pelaku mengaku memakai nomor baru karena HP hilang/rusak agar korban tidak menelepon nomor lama yang asli.',
    regex:
      /\b(ini\s+nomor\s+baru|nomor\s+baru\s+(?:saya|aku|mama|papa|ayah|ibu|kakak|adik)|ganti\s+nomor|hp\s+(?:hilang|rusak|jatuh|error)|nomor\s+lama\s+(?:mati|rusak|error|hilang)|save\s+nomor\s+ini|simpan\s+nomor\s+ini|halo\s+(?:ma|pa|mah|pah|bu|pak)\s+ini\s+(?:aku|saya)|ini\s+anakmu)\b/gi,
  },
  {
    id: 'urgency',
    category: 'urgency',
    severity: 'tinggi',
    title: 'Pola Kalimat Urgensi & Kepanikan Palsu',
    detail:
      'Penipu menekan korban dengan kondisi darurat, ancaman pemblokiran, atau batas waktu singkat supaya korban panik dan tidak sempat memverifikasi.',
    regex:
      /\b(darurat|segera|sekarang\s+juga|cepat\s+transfer|butuh\s+(?:uang|dana)\s+(?:cepat|sekarang)|kecelakaan|ditangkap|kantor\s+polisi|rumah\s+sakit|igd|masuk\s+rs|diblokir|pemblokiran|suspended|akun\s+akan\s+ditutup|dalam\s+\d+\s+(?:menit|jam)|batas\s+waktu|jangan\s+bilang\s+siapa|rahasia\s+dulu|mendesak|penting\s+banget|tilang\s+elektronik|surat\s+tilang|tagihan\s+pajak)\b/gi,
  },
  {
    id: 'money_credential',
    category: 'money',
    severity: 'sedang',
    title: 'Permintaan Transfer Dana atau Kode Rahasia (OTP/PIN)',
    detail:
      'Terdapat permintaan pengiriman uang, nomor rekening, atau kode rahasia perbankan yang tidak boleh dibagikan ke siapa pun.',
    regex:
      /\b(transfer|tf\s+dulu|kirim\s+(?:uang|dana)|pinjam\s+dulu|talangin|norek|no\.?\s*rek|rekening|kode\s+otp|otp|kode\s+verifikasi|pin\s+atm|cvv|qris|rp\.?\s*\d[\d.,]*\s*(?:rb|ribu|jt|juta)?|\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu))\b/gi,
  },
];

const OFFICIAL_DOMAIN_ALLOWLIST = [
  'bca.co.id',
  'klikbca.com',
  'bri.co.id',
  'bankmandiri.co.id',
  'bni.co.id',
  'bankbsi.co.id',
  'dana.id',
  'ovo.id',
  'gopay.co.id',
  'jne.co.id',
  'jet.co.id',
  'posindonesia.co.id',
  'pajak.go.id',
  'komdigi.go.id',
  'polri.go.id',
  'bpjs-kesehatan.go.id',
];

const BRAND_KEYWORDS = [
  'bca',
  'mybca',
  'klikbca',
  'bri',
  'brimo',
  'mandiri',
  'livin',
  'bni',
  'bsi',
  'dana',
  'ovo',
  'gopay',
  'shopeepay',
  'jne',
  'jnt',
  'posindonesia',
  'pajak',
  'djp',
  'tilang',
  'etle',
  'polri',
  'bpjs',
  'undangan',
  'resi',
];

const SHORTENER_HOSTS = ['bit.ly', 'tinyurl.com', 's.id', 'cutt.ly', 'shorturl.at', 'rebrand.ly', 't.co', 'is.gd'];
const RISKY_TLDS = ['.xyz', '.top', '.click', '.icu', '.site', '.cfd', '.live', '.buzz', '.vip', '.online', '.shop'];

function inspectUrl(rawUrl: string): { url: string; hostname: string; suspicious: boolean; reason: string } {
  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  let hostname = '';
  let pathname = '';
  let protocol = 'https:';
  try {
    const parsed = new URL(normalized);
    hostname = parsed.hostname.toLowerCase();
    pathname = parsed.pathname.toLowerCase();
    protocol = parsed.protocol;
  } catch {
    return {
      url: rawUrl,
      hostname: rawUrl,
      suspicious: true,
      reason: 'Format tautan tidak standar dan berpotensi menyembunyikan tujuan asli.',
    };
  }

  if (/\.(apk|exe|bat|scr|msi)(\?|$)/i.test(pathname) || /\.apk\b/i.test(rawUrl)) {
    return {
      url: rawUrl,
      hostname,
      suspicious: true,
      reason: 'Tautan mengarah langsung ke file aplikasi berbahaya (.apk/.exe).',
    };
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    return {
      url: rawUrl,
      hostname,
      suspicious: true,
      reason: 'Tautan memakai alamat IP mentah tanpa nama domain resmi.',
    };
  }

  if (hostname.includes('xn--')) {
    return {
      url: rawUrl,
      hostname,
      suspicious: true,
      reason: 'Domain memakai karakter penyamaran Punycode (homograph attack).',
    };
  }

  if (SHORTENER_HOSTS.some((s) => hostname === s || hostname.endsWith(`.${s}`))) {
    return {
      url: rawUrl,
      hostname,
      suspicious: true,
      reason: 'Pemendek tautan menyembunyikan alamat tujuan sebenarnya.',
    };
  }

  const isOfficial = OFFICIAL_DOMAIN_ALLOWLIST.some(
    (official) => hostname === official || hostname.endsWith(`.${official}`)
  );

  if (!isOfficial) {
    const matchedBrand = BRAND_KEYWORDS.find((brand) => hostname.includes(brand));
    if (matchedBrand) {
      return {
        url: rawUrl,
        hostname,
        suspicious: true,
        reason: `Domain menyebut "${matchedBrand}" tetapi bukan domain resmi institusi terkait.`,
      };
    }

    if (RISKY_TLDS.some((tld) => hostname.endsWith(tld))) {
      return {
        url: rawUrl,
        hostname,
        suspicious: true,
        reason: 'Memakai ekstensi domain berisiko tinggi yang sering dipakai situs tiruan.',
      };
    }
  }

  if (rawUrl.toLowerCase().startsWith('http://')) {
    return {
      url: rawUrl,
      hostname,
      suspicious: true,
      reason: 'Tautan tidak terenkripsi (HTTP tanpa HTTPS).',
    };
  }

  return {
    url: rawUrl,
    hostname,
    suspicious: false,
    reason: isOfficial ? 'Domain resmi terverifikasi dalam daftar institusi.' : 'Tidak ditemukan anomali struktur URL yang mencolok, tetap pastikan pengirim dikenal.',
  };
}

function buildHighlightedSegments(
  input: string,
  spans: { start: number; end: number; category: HighlightCategory }[]
): TextSegment[] {
  if (spans.length === 0) return [{ text: input }];
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: { start: number; end: number; category: HighlightCategory }[] = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (!last || span.start >= last.end) {
      merged.push({ ...span });
    }
  }

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const span of merged) {
    if (span.start > cursor) {
      segments.push({ text: input.slice(cursor, span.start) });
    }
    segments.push({
      text: input.slice(span.start, span.end),
      category: span.category,
    });
    cursor = span.end;
  }
  if (cursor < input.length) {
    segments.push({ text: input.slice(cursor) });
  }
  return segments;
}

export function analyzeMessageAndLinks(rawText: string): MessageScanResult {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const text = rawText.trim();

  const findings: ScanFinding[] = [];
  const spans: { start: number; end: number; category: HighlightCategory }[] = [];

  for (const rule of PATTERN_RULES) {
    const matches: string[] = [];
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const matchedText = m[0];
      matches.push(matchedText);
      spans.push({
        start: m.index,
        end: m.index + matchedText.length,
        category: rule.category,
      });
    }
    if (matches.length > 0) {
      findings.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        detail: rule.detail,
        matchedTerms: Array.from(new Set(matches)).slice(0, 6),
      });
    }
  }

  const urlRegex = /(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\/(?:[^\s<>"{}|\\^`[\]]*)/gi;
  const extractedUrls: { url: string; hostname: string; suspicious: boolean; reason: string }[] = [];
  const seenUrls = new Set<string>();

  let urlMatch: RegExpExecArray | null;
  while ((urlMatch = urlRegex.exec(text)) !== null) {
    const candidate = urlMatch[0].replace(/[.,;!?)]+$/, '');
    if (seenUrls.has(candidate)) continue;
    seenUrls.add(candidate);
    const inspected = inspectUrl(candidate);
    extractedUrls.push(inspected);
    if (inspected.suspicious) {
      spans.push({
        start: urlMatch.index,
        end: urlMatch.index + candidate.length,
        category: 'url',
      });
    }
  }

  const suspiciousUrls = extractedUrls.filter((u) => u.suspicious);
  if (suspiciousUrls.length > 0) {
    findings.push({
      id: 'suspicious_url',
      category: 'url',
      severity: 'tinggi',
      title: 'Struktur Tautan Mencurigakan / Tiruan',
      detail: suspiciousUrls.map((u) => `${u.hostname}: ${u.reason}`).join(' '),
      matchedTerms: suspiciousUrls.map((u) => u.url).slice(0, 4),
    });
  }

  // Compute overall risk
  const hasApkOrDangerousFile = findings.some((f) => f.id === 'dangerous_file');
  const hasImpersonation = findings.some((f) => f.id === 'impersonation');
  const hasUrgency = findings.some((f) => f.id === 'urgency');
  const hasMoney = findings.some((f) => f.id === 'money_credential');
  const hasBadUrl = suspiciousUrls.length > 0;

  let riskLevel: RiskLevel = 'aman';
  if (
    hasApkOrDangerousFile ||
    (hasBadUrl && (hasUrgency || hasImpersonation || hasMoney)) ||
    (hasImpersonation && (hasUrgency || hasMoney)) ||
    findings.filter((f) => f.severity === 'tinggi').length >= 2
  ) {
    riskLevel = 'berbahaya';
  } else if (findings.length > 0 || suspiciousUrls.length > 0) {
    riskLevel = 'waspada';
  }

  const segments = buildHighlightedSegments(text, spans);
  const shortSnippet = text.length > 85 ? `${text.slice(0, 82)}...` : text;
  const highlightedList = findings.map((f) => `- ${f.title}`).join('\n');

  const whatsappWarning =
    riskLevel === 'aman'
      ? `[INFO CEKAMAN]\nPesan yang diperiksa tidak menunjukkan pola penipuan umum. Tetap pastikan identitas pengirim sebelum melakukan transaksi apa pun.`
      : `[PERINGATAN KELUARGA - MOHON DIBACA]\nStatus Pemeriksaan: ${
          riskLevel === 'berbahaya' ? 'BERBAHAYA (INDIKASI KUAT PENIPUAN)' : 'WASPADA (PERLU VERIFIKASI)'
        }\n\nMohon JANGAN klik tautan, jangan instal file (.apk), dan JANGAN transfer uang terkait pesan berikut:\n"${shortSnippet}"\n\nTemuan:\n${highlightedList}\n\nLangkah Wajib:\n1. TAHAN transaksi sekarang.\n2. TANYA Kata Sandi Rahasia Keluarga kita.\n3. TELEPON langsung ke nomor telepon lama yang sudah tersimpan di kontak.`;

  const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsedMs = Math.max(1, Math.round(endTime - startTime));

  return {
    riskLevel,
    findings,
    segments,
    extractedUrls,
    whatsappWarning,
    elapsedMs,
    summary: shortSnippet,
  };
}
