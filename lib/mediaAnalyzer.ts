import type { RiskLevel } from './storage';

export const MAX_MEDIA_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const ALLOWED_AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg'];

const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_AUDIO_MIMES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/ogg', 'application/ogg'];

export interface MediaValidationResult {
  valid: boolean;
  kind?: 'image' | 'audio';
  errorTitle?: string;
  errorMessage?: string;
}

export interface MediaAnomalyIndicator {
  title: string;
  detail: string;
  severity: 'tinggi' | 'sedang' | 'info';
}

export interface ImageInspectionResult {
  kind: 'image';
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  magicFormat: string;
  extensionMatchesMagic: boolean;
  width: number;
  height: number;
  hexPreview: string;
  hasCameraExif: boolean;
  detectedSoftwareTags: string[];
  elaMeanDiff: number;
  elaPeakRegionDiff: number;
  elaPreviewUrl: string;
  originalPreviewUrl: string;
  riskLevel: RiskLevel;
  indicators: MediaAnomalyIndicator[];
  whatsappWarning: string;
}

export interface AudioInspectionResult {
  kind: 'audio';
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  magicFormat: string;
  extensionMatchesMagic: boolean;
  durationSec: number;
  sampleRate: number;
  channels: number;
  hexPreview: string;
  detectedEncoderTags: string[];
  bandEnergy: {
    low: number;
    speech: number;
    presence: number;
    high: number;
  };
  highFreqCutoffDetected: boolean;
  silenceRatio: number;
  waveformBars: number[];
  spectrogramGrid: number[][];
  riskLevel: RiskLevel;
  indicators: MediaAnomalyIndicator[];
  whatsappWarning: string;
}

export type MediaInspectionResult = ImageInspectionResult | AudioInspectionResult;

export function validateMediaFile(file: File): MediaValidationResult {
  const parts = file.name.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';

  const isImageExt = ALLOWED_IMAGE_EXTENSIONS.includes(ext);
  const isAudioExt = ALLOWED_AUDIO_EXTENSIONS.includes(ext);

  if (!isImageExt && !isAudioExt) {
    return {
      valid: false,
      errorTitle: 'Format File Tidak Didukung',
      errorMessage: `File ".${ext || 'tanpa ekstensi'}" ditolak. Unggah hanya gambar (.jpg, .png, .webp) atau audio (.mp3, .wav, .ogg).`,
    };
  }

  const mime = (file.type || '').toLowerCase();
  if (mime) {
    if (isImageExt && !ALLOWED_IMAGE_MIMES.includes(mime)) {
      return {
        valid: false,
        errorTitle: 'Tipe File Tidak Sesuai',
        errorMessage: `Tipe media "${mime}" tidak cocok dengan format gambar yang diizinkan (.jpg, .png, .webp).`,
      };
    }
    if (isAudioExt && !ALLOWED_AUDIO_MIMES.includes(mime)) {
      return {
        valid: false,
        errorTitle: 'Tipe Audio Tidak Sesuai',
        errorMessage: `Tipe media "${mime}" tidak cocok dengan format audio yang diizinkan (.mp3, .wav, .ogg).`,
      };
    }
  }

  if (file.size <= 0) {
    return {
      valid: false,
      errorTitle: 'File Kosong atau Rusak',
      errorMessage: 'Ukuran file 0 byte sehingga tidak dapat diperiksa.',
    };
  }

  if (file.size > MAX_MEDIA_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      errorTitle: 'Ukuran File Melebihi Batas 15 MB',
      errorMessage: `Ukuran file Anda ${sizeMb} MB melebihi batas maksimal 15 MB agar pemrosesan peramban tetap cepat dan aman.`,
    };
  }

  return {
    valid: true,
    kind: isImageExt ? 'image' : 'audio',
  };
}

function bytesToHexPreview(bytes: Uint8Array, limit = 48): string {
  return Array.from(bytes.slice(0, limit))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

function extractAsciiStrings(bytes: Uint8Array, maxScanBytes = 262144): string {
  const len = Math.min(bytes.length, maxScanBytes);
  let result = '';
  for (let i = 0; i < len; i++) {
    const code = bytes[i];
    if (code >= 32 && code <= 126) {
      result += String.fromCharCode(code);
    } else {
      result += ' ';
    }
  }
  return result;
}

function detectMagicFormat(bytes: Uint8Array): string {
  if (bytes.length < 12) return 'Tidak Dikenal';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'JPEG (FF D8 FF)';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'PNG (89 50 4E 47)';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'WebP (RIFF/WEBP)';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return 'WAV (RIFF/WAVE)';
  }
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
    return 'OGG (OggS)';
  }
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    return 'MP3 (ID3 / MPEG Frame)';
  }
  return 'Signature Biner Tidak Cocok';
}

const IMAGE_EDITING_SIGNATURES = [
  'Adobe Photoshop',
  'Photoshop',
  'GIMP',
  'Canva',
  'PicsArt',
  'Pixlr',
  'Snapseed',
  'Corel',
  'Midjourney',
  'DALL-E',
  'Stable Diffusion',
  'ComfyUI',
  'Automatic1111',
  'C2PA',
  'Remini',
  'Photopea',
  'Lightroom',
];

const AUDIO_SYNTH_SIGNATURES = [
  'ElevenLabs',
  'Coqui',
  'XTTS',
  'Bark',
  'Lavf',
  'FFmpeg',
  'LAME',
  'RVC',
  'Suno',
  'Murf',
  'PlayHT',
];

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat pratinjau gambar di memori peramban.'));
    img.src = dataUrl;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file ke memori peramban.'));
    reader.readAsDataURL(file);
  });
}

async function computeErrorLevelAnalysis(
  img: HTMLImageElement
): Promise<{ meanDiff: number; peakRegionDiff: number; elaDataUrl: string }> {
  const maxDim = 320;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(32, Math.round((img.naturalWidth || 100) * scale));
  const h = Math.max(32, Math.round((img.naturalHeight || 100) * scale));

  const origCanvas = document.createElement('canvas');
  origCanvas.width = w;
  origCanvas.height = h;
  const origCtx = origCanvas.getContext('2d');
  if (!origCtx) {
    return { meanDiff: 0, peakRegionDiff: 0, elaDataUrl: '' };
  }
  origCtx.drawImage(img, 0, 0, w, h);
  const origData = origCtx.getImageData(0, 0, w, h);

  const reencodedUrl = origCanvas.toDataURL('image/jpeg', 0.9);
  const reImg = await loadImageElement(reencodedUrl);

  const reCanvas = document.createElement('canvas');
  reCanvas.width = w;
  reCanvas.height = h;
  const reCtx = reCanvas.getContext('2d');
  if (!reCtx) {
    return { meanDiff: 0, peakRegionDiff: 0, elaDataUrl: '' };
  }
  reCtx.drawImage(reImg, 0, 0, w, h);
  const reData = reCtx.getImageData(0, 0, w, h);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    return { meanDiff: 0, peakRegionDiff: 0, elaDataUrl: '' };
  }
  const outImgData = outCtx.createImageData(w, h);

  let totalDiff = 0;
  const cols = 8;
  const rows = 8;
  const cellW = Math.max(1, Math.floor(w / cols));
  const cellH = Math.max(1, Math.floor(h / rows));
  const cellSums = new Float64Array(cols * rows);
  const cellCounts = new Uint32Array(cols * rows);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dr = Math.abs(origData.data[idx] - reData.data[idx]);
      const dg = Math.abs(origData.data[idx + 1] - reData.data[idx + 1]);
      const db = Math.abs(origData.data[idx + 2] - reData.data[idx + 2]);
      const diff = (dr + dg + db) / 3;
      totalDiff += diff;

      const cx = Math.min(cols - 1, Math.floor(x / cellW));
      const cy = Math.min(rows - 1, Math.floor(y / cellH));
      const cellIdx = cy * cols + cx;
      cellSums[cellIdx] += diff;
      cellCounts[cellIdx] += 1;

      const amplified = Math.min(255, Math.round(diff * 14));
      outImgData.data[idx] = amplified;
      outImgData.data[idx + 1] = Math.round(amplified * 0.45);
      outImgData.data[idx + 2] = Math.max(18, 255 - amplified);
      outImgData.data[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImgData, 0, 0);
  const meanDiff = totalDiff / (w * h);
  let maxCellMean = 0;
  for (let i = 0; i < cellSums.length; i++) {
    if (cellCounts[i] > 0) {
      const cellMean = cellSums[i] / cellCounts[i];
      if (cellMean > maxCellMean) maxCellMean = cellMean;
    }
  }

  return {
    meanDiff: Number(meanDiff.toFixed(2)),
    peakRegionDiff: Number(maxCellMean.toFixed(2)),
    elaDataUrl: outCanvas.toDataURL('image/png'),
  };
}

// Pure TypeScript Radix-2 Cooley-Tukey FFT on real-valued window
function computeMagnitudeSpectrum(samples: Float32Array): Float32Array {
  const n = samples.length; // Must be power of 2 (1024)
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = samples[i] * hann;
  }

  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = (-2 * Math.PI) / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = k * step;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const tr = wr * re[i + k + half] - wi * im[i + k + half];
        const ti = wr * im[i + k + half] + wi * re[i + k + half];
        re[i + k + half] = re[i + k] - tr;
        im[i + k + half] = im[i + k] - ti;
        re[i + k] += tr;
        im[i + k] += ti;
      }
    }
  }

  const mags = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    mags[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]) / n;
  }
  return mags;
}

export async function analyzeMediaFile(file: File): Promise<MediaInspectionResult> {
  const validation = validateMediaFile(file);
  if (!validation.valid || !validation.kind) {
    throw new Error(validation.errorMessage || 'File tidak valid.');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const hexPreview = bytesToHexPreview(bytes, 48);
  const magicFormat = detectMagicFormat(bytes);
  const asciiHeader = extractAsciiStrings(bytes, 262144);
  const ext = file.name.toLowerCase().split('.').pop() || '';

  if (validation.kind === 'image') {
    const extensionMatchesMagic =
      ((ext === 'jpg' || ext === 'jpeg') && magicFormat.startsWith('JPEG')) ||
      (ext === 'png' && magicFormat.startsWith('PNG')) ||
      (ext === 'webp' && magicFormat.startsWith('WebP'));

    const detectedSoftwareTags = IMAGE_EDITING_SIGNATURES.filter((sig) =>
      asciiHeader.toLowerCase().includes(sig.toLowerCase())
    );
    const hasCameraExif =
      /\b(Exif|Canon|Nikon|SONY|SAMSUNG|Apple|iPhone|Xiaomi|OPPO|vivo|realme|FUJIFILM)\b/.test(
        asciiHeader
      );

    const originalPreviewUrl = await readFileAsDataUrl(file);
    const img = await loadImageElement(originalPreviewUrl);
    const ela = await computeErrorLevelAnalysis(img);

    const indicators: MediaAnomalyIndicator[] = [];
    if (!extensionMatchesMagic) {
      indicators.push({
        title: 'Header Biner Tidak Cocok dengan Ekstensi File',
        detail: `Ekstensi file .${ext} tetapi signature biner terbaca sebagai ${magicFormat}. File berpotensi dimodifikasi atau disamarkan.`,
        severity: 'tinggi',
      });
    }

    if (detectedSoftwareTags.length > 0) {
      indicators.push({
        title: 'Jejak Perangkat Lunak Penyuntingan / AI Terdeteksi',
        detail: `Metadata biner mengandung penanda: ${detectedSoftwareTags.join(', ')}. Gambar kemungkinan disunting (mis. nominal bukti transfer) atau dibuat oleh generator AI.`,
        severity: 'tinggi',
      });
    }

    if (!hasCameraExif) {
      indicators.push({
        title: 'Metadata Kamera Asli (EXIF) Tidak Ditemukan',
        detail:
          'Gambar tidak memuat informasi perangkat kamera asli. Hal ini umum pada tangkapan layar, gambar hasil unduhan media sosial, atau media hasil generator AI.',
        severity: 'sedang',
      });
    }

    if (ela.peakRegionDiff > Math.max(6.5, ela.meanDiff * 2.8)) {
      indicators.push({
        title: 'Anomali Kompresi Lokal (Error Level Analysis)',
        detail: `Ditemukan area dengan selisih kompresi tinggi (${ela.peakRegionDiff} vs rata-rata ${ela.meanDiff}). Pola ini sering muncul saat angka atau teks pada bukti transfer ditempel ulang.`,
        severity: 'tinggi',
      });
    }

    if (indicators.length === 0) {
      indicators.push({
        title: 'Struktur Biner dan Kompresi Konsisten',
        detail:
          'Header biner sesuai format, tidak ditemukan jejak perangkat lunak penyuntingan di metadata awal, dan sebaran kompresi tampak merata.',
        severity: 'info',
      });
    }

    const highCount = indicators.filter((i) => i.severity === 'tinggi').length;
    const medCount = indicators.filter((i) => i.severity === 'sedang').length;
    const riskLevel: RiskLevel = highCount >= 1 ? 'berbahaya' : medCount >= 1 ? 'waspada' : 'aman';

    const whatsappWarning =
      riskLevel === 'aman'
        ? `[INFO CEKAMAN]\nGambar "${file.name}" (${img.naturalWidth}x${img.naturalHeight}) tidak menunjukkan anomali header biner mencolok. Tetap verifikasi mutasi rekening langsung lewat aplikasi bank resmi.`
        : `[PERINGATAN KELUARGA - PERIKSA BUKTI GAMBAR]\nFile "${file.name}" berstatus ${
            riskLevel === 'berbahaya' ? 'BERBAHAYA' : 'WASPADA'
          } saat pemeriksaan metadata & kompresi.\n\nCatatan:\n${indicators
            .filter((i) => i.severity !== 'info')
            .map((i) => `- ${i.title}`)
            .join('\n')}\n\nJangan percaya tangkapan layar bukti transfer sebelum mengecek saldo masuk langsung di aplikasi perbankan resmi.`;

    return {
      kind: 'image',
      fileName: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type || 'image/*',
      magicFormat,
      extensionMatchesMagic,
      width: img.naturalWidth,
      height: img.naturalHeight,
      hexPreview,
      hasCameraExif,
      detectedSoftwareTags,
      elaMeanDiff: ela.meanDiff,
      elaPeakRegionDiff: ela.peakRegionDiff,
      elaPreviewUrl: ela.elaDataUrl,
      originalPreviewUrl,
      riskLevel,
      indicators,
      whatsappWarning,
    };
  }

  // Audio inspection
  const extensionMatchesMagic =
    (ext === 'mp3' && magicFormat.startsWith('MP3')) ||
    (ext === 'wav' && magicFormat.startsWith('WAV')) ||
    (ext === 'ogg' && magicFormat.startsWith('OGG'));

  const tailBytes = bytes.length > 65536 ? bytes.slice(bytes.length - 65536) : new Uint8Array(0);
  const combinedAscii = `${asciiHeader} ${extractAsciiStrings(tailBytes, 65536)}`;
  const detectedEncoderTags = AUDIO_SYNTH_SIGNATURES.filter((sig) =>
    combinedAscii.toLowerCase().includes(sig.toLowerCase())
  );

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Peramban tidak mendukung Web Audio API untuk pembacaan spektrum audio.');
  }

  const audioCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await audioCtx.decodeAudioData(buffer.slice(0));
  } finally {
    await audioCtx.close().catch(() => undefined);
  }

  const channelData = decoded.getChannelData(0);
  const sampleRate = decoded.sampleRate;
  const durationSec = Number(decoded.duration.toFixed(2));

  // Waveform bars (48 segments)
  const barCount = 48;
  const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
  const waveformBars: number[] = [];
  let silentSamples = 0;
  for (let i = 0; i < channelData.length; i += 8) {
    if (Math.abs(channelData[i]) < 0.004) silentSamples++;
  }
  const silenceRatio = Number((silentSamples / Math.max(1, Math.ceil(channelData.length / 8))).toFixed(2));

  for (let b = 0; b < barCount; b++) {
    let peak = 0;
    const start = b * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    for (let i = start; i < end; i += 4) {
      const v = Math.abs(channelData[i]);
      if (v > peak) peak = v;
    }
    waveformBars.push(Number(Math.min(1, peak).toFixed(3)));
  }

  // Spectrogram & frequency band distribution using 1024-pt FFT across 24 slices
  const fftSize = 1024;
  const slices = 24;
  const freqBins = 24;
  const spectrogramGrid: number[][] = [];

  let lowSum = 0;
  let speechSum = 0;
  let presenceSum = 0;
  let highSum = 0;

  const hop = Math.max(fftSize, Math.floor(Math.max(0, channelData.length - fftSize) / slices));
  for (let s = 0; s < slices; s++) {
    const start = Math.min(Math.max(0, channelData.length - fftSize), s * hop);
    const windowSamples = new Float32Array(fftSize);
    for (let i = 0; i < fftSize && start + i < channelData.length; i++) {
      windowSamples[i] = channelData[start + i];
    }
    const mags = computeMagnitudeSpectrum(windowSamples);
    const binHz = sampleRate / fftSize;

    for (let k = 1; k < mags.length; k++) {
      const hz = k * binHz;
      const e = mags[k];
      if (hz < 1000) lowSum += e;
      else if (hz < 4000) speechSum += e;
      else if (hz < 8000) presenceSum += e;
      else highSum += e;
    }

    const row: number[] = [];
    const binsPerBucket = Math.max(1, Math.floor(mags.length / freqBins));
    for (let fb = 0; fb < freqBins; fb++) {
      let sum = 0;
      for (let j = 0; j < binsPerBucket; j++) {
        sum += mags[fb * binsPerBucket + j] || 0;
      }
      const avg = sum / binsPerBucket;
      const dbNorm = Math.min(1, Math.max(0, (Math.log10(avg + 1e-5) + 5) / 3.2));
      row.push(Number(dbNorm.toFixed(2)));
    }
    spectrogramGrid.push(row);
  }

  const totalBand = lowSum + speechSum + presenceSum + highSum + 1e-6;
  const bandEnergy = {
    low: Math.round((lowSum / totalBand) * 100),
    speech: Math.round((speechSum / totalBand) * 100),
    presence: Math.round((presenceSum / totalBand) * 100),
    high: Math.round((highSum / totalBand) * 100),
  };

  const highFreqCutoffDetected = bandEnergy.high < 3 && sampleRate >= 22050;

  const indicators: MediaAnomalyIndicator[] = [];
  if (!extensionMatchesMagic) {
    indicators.push({
      title: 'Header Biner Audio Tidak Sesuai Ekstensi',
      detail: `Ekstensi .${ext} berbeda dengan header biner (${magicFormat}).`,
      severity: 'tinggi',
    });
  }
  if (detectedEncoderTags.some((t) => ['ElevenLabs', 'Coqui', 'XTTS', 'Bark', 'RVC', 'Suno', 'Murf', 'PlayHT'].includes(t))) {
    indicators.push({
      title: 'Penanda Generator Suara AI Terdeteksi di Header',
      detail: `Header file memuat string encoder/sintesis suara: ${detectedEncoderTags.join(', ')}.`,
      severity: 'tinggi',
    });
  } else if (detectedEncoderTags.length > 0) {
    indicators.push({
      title: 'Audio Melalui Pemrosesan Ulang / Transcoding',
      detail: `Ditemukan penanda encoder (${detectedEncoderTags.join(', ')}), menandakan rekaman telah diolah ulang.`,
      severity: 'sedang',
    });
  }
  if (highFreqCutoffDetected) {
    indicators.push({
      title: 'Pemotongan Spektrum Frekuensi Tinggi (>8 kHz)',
      detail: `Energi frekuensi tinggi hanya ${bandEnergy.high}% meski sample rate ${(sampleRate / 1000).toFixed(1)} kHz. Rekaman kloning suara AI atau kompresi ekstrem sering kehilangan detail udara di atas 8 kHz.`,
      severity: 'sedang',
    });
  }
  if (silenceRatio > 0.42) {
    indicators.push({
      title: 'Pola Hening / Jeda Sangat Seragam',
      detail: `${Math.round(silenceRatio * 100)}% sampel mendekati hening total tanpa derau latar alami, sering ditemukan pada suara sintetis TTS.`,
      severity: 'sedang',
    });
  }
  if (indicators.length === 0) {
    indicators.push({
      title: 'Profil Spektrum & Header Audio Wajar',
      detail: 'Distribusi frekuensi suara manusia dan latar ruangan tampak alami tanpa jejak sintesis di metadata.',
      severity: 'info',
    });
  }

  const highCount = indicators.filter((i) => i.severity === 'tinggi').length;
  const medCount = indicators.filter((i) => i.severity === 'sedang').length;
  const riskLevel: RiskLevel = highCount >= 1 || medCount >= 2 ? 'berbahaya' : medCount >= 1 ? 'waspada' : 'aman';

  const whatsappWarning =
    riskLevel === 'aman'
      ? `[INFO CEKAMAN]\nRekaman audio "${file.name}" (${durationSec} detik) tidak menunjukkan anomali spektrum mencolok. Jika berisi permintaan transfer mendadak, tetap telepon nomor lama dan tanyakan kata sandi rahasia.`
      : `[PERINGATAN KELUARGA - WASPADA KLONING SUARA]\nRekaman audio "${file.name}" (${durationSec} detik) berstatus ${
          riskLevel === 'berbahaya' ? 'BERBAHAYA' : 'WASPADA'
        }.\n\nTemuan:\n${indicators
          .filter((i) => i.severity !== 'info')
          .map((i) => `- ${i.title}`)
          .join('\n')}\n\nSuara yang mirip anggota keluarga bisa ditiru AI. WAJIB telepon nomor lama dan tanyakan Kata Sandi Rahasia Keluarga sebelum transfer!`;

  return {
    kind: 'audio',
    fileName: file.name,
    fileSizeBytes: file.size,
    mimeType: file.type || 'audio/*',
    magicFormat,
    extensionMatchesMagic,
    durationSec,
    sampleRate,
    channels: decoded.numberOfChannels,
    hexPreview,
    detectedEncoderTags,
    bandEnergy,
    highFreqCutoffDetected,
    silenceRatio,
    waveformBars,
    spectrogramGrid,
    riskLevel,
    indicators,
    whatsappWarning,
  };
}
