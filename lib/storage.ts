export type RiskLevel = 'aman' | 'waspada' | 'berbahaya';

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  trustedPhone: string;
}

export interface ScanHistoryItem {
  id: string;
  source: 'pesan' | 'media';
  summary: string;
  riskLevel: RiskLevel;
  findingsCount: number;
  timestamp: string;
}

const KEYS = {
  DEVICE_ID: 'perisai_device_id',
  ELDER_MODE: 'perisai_elder_mode',
  SAFE_WORD: 'perisai_safe_word',
  SAFE_HINT: 'perisai_safe_hint',
  FAMILY_MEMBERS: 'perisai_family_members',
  SCAN_HISTORY: 'perisai_scan_history',
  CONFIRMED_REPORTS: 'perisai_confirmed_reports',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'dev_ssr_placeholder';
  try {
    const existing = window.localStorage.getItem(KEYS.DEVICE_ID);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const newId = `dev_${randomPart}`;
    window.localStorage.setItem(KEYS.DEVICE_ID, newId);
    return newId;
  } catch {
    return `dev_fallback_${Date.now().toString(36)}`;
  }
}

export function getElderMode(): boolean {
  return safeRead<boolean>(KEYS.ELDER_MODE, false);
}

export function setElderMode(enabled: boolean): void {
  safeWrite(KEYS.ELDER_MODE, enabled);
}

export function getSafeWordConfig(): { safeWord: string; hint: string } {
  return {
    safeWord: safeRead<string>(KEYS.SAFE_WORD, ''),
    hint: safeRead<string>(KEYS.SAFE_HINT, ''),
  };
}

export function setSafeWordConfig(safeWord: string, hint: string): void {
  safeWrite(KEYS.SAFE_WORD, safeWord.trim());
  safeWrite(KEYS.SAFE_HINT, hint.trim());
}

export function getFamilyMembers(): FamilyMember[] {
  return safeRead<FamilyMember[]>(KEYS.FAMILY_MEMBERS, []);
}

export function saveFamilyMembers(members: FamilyMember[]): void {
  safeWrite(KEYS.FAMILY_MEMBERS, members);
}

export function getScanHistory(): ScanHistoryItem[] {
  return safeRead<ScanHistoryItem[]>(KEYS.SCAN_HISTORY, []);
}

export function addScanHistory(item: Omit<ScanHistoryItem, 'id' | 'timestamp'>): ScanHistoryItem[] {
  const current = getScanHistory();
  const next: ScanHistoryItem[] = [
    {
      ...item,
      id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    },
    ...current,
  ].slice(0, 30);
  safeWrite(KEYS.SCAN_HISTORY, next);
  return next;
}

export function clearScanHistory(): void {
  safeWrite(KEYS.SCAN_HISTORY, []);
}

export function getConfirmedReportIds(): string[] {
  return safeRead<string[]>(KEYS.CONFIRMED_REPORTS, []);
}

export function markReportConfirmedLocally(reportId: string): string[] {
  const current = getConfirmedReportIds();
  if (current.includes(reportId)) return current;
  const next = [...current, reportId];
  safeWrite(KEYS.CONFIRMED_REPORTS, next);
  return next;
}
