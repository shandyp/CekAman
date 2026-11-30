import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
const oAuthClientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
export const hasFirestoreDatabase = Boolean(databaseId);
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const auth = getAuth(app);

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'] as const;

export interface AppAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

const gmailGoogleProvider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  gmailGoogleProvider.addScope(scope);
}
gmailGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedGisUser: AppAuthUser | null = null;
let preferGisFallback = false;
let domainCheckStarted = false;
let gisScriptPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In hanya tersedia di peramban.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) {
    return gisScriptPromise;
  }

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Gagal memuat layanan masuk Google.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Gagal memuat skrip otentikasi Google.'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

async function checkDomainAuthorizationAndPreloadGis(): Promise<void> {
  if (typeof window === 'undefined' || domainCheckStarted) return;
  domainCheckStarted = true;

  if (oAuthClientId) {
    loadGisScript().catch(() => {
      // Preload best-effort only
    });
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return;
    const data = (await res.json()) as { authorizedDomains?: string[] };
    const domains = Array.isArray(data.authorizedDomains) ? data.authorizedDomains : [];
    const currentHost = window.location.hostname;
    const isAuthorized = domains.some(
      (d) => d === currentHost || (d.startsWith('*.') && currentHost.endsWith(d.slice(1)))
    );
    if (!isAuthorized && oAuthClientId) {
      preferGisFallback = true;
    }
  } catch {
    // Ignore network failures; signInWithPopup fallback will still catch auth/unauthorized-domain
  }
}

function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Jendela masuk Google ditutup sebelum proses selesai.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Jendela masuk Google diblokir oleh peramban. Izinkan pop-up lalu coba lagi.';
  }
  if (
    message.includes('access_denied') ||
    code === 'auth/operation-not-allowed' ||
    message.includes('403')
  ) {
    return 'Akses Google OAuth ditolak (403: access_denied). Jika Anda bukan pemilik aplikasi, pastikan status OAuth Consent Screen di Google Cloud Console sudah diubah dari "Testing" ke "In Production" agar pengguna umum dapat mendaftar.';
  }
  return message || 'Gagal masuk dengan Google. Silakan coba lagi.';
}

async function signInWithGIS(
  requestGmailScope: boolean,
  loginHint?: string | null
): Promise<{ user: AppAuthUser; accessToken: string | null }> {
  if (!oAuthClientId) {
    throw new Error(
      `Domain "${window.location.hostname}" belum diotorisasi di Firebase Authentication. Tambahkan domain ini pada Authorized Domains di Firebase Console.`
    );
  }

  if (!window.google?.accounts?.oauth2) {
    await loadGisScript();
  }
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Layanan otentikasi Google belum siap. Muat ulang halaman lalu coba lagi.');
  }

  const scopesToRequest = requestGmailScope
    ? [...SCOPES, 'openid', 'email', 'profile'].join(' ')
    : 'openid email profile';

  const accessToken = await new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: oAuthClientId,
      scope: scopesToRequest,
      prompt: loginHint ? '' : 'select_account',
      callback: (response: GisTokenResponse) => {
        if (response.error || !response.access_token) {
          const desc = response.error_description || response.error || '';
          if (desc.includes('access_denied')) {
            reject(
              new Error(
                'Akses Google OAuth ditolak (403: access_denied). Pastikan OAuth Consent Screen di Google Cloud Console berstatus "In Production" untuk pengguna umum.'
              )
            );
            return;
          }
          reject(
            new Error(desc || 'Izin masuk Google tidak disetujui atau dibatalkan.')
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'Jendela masuk Google diblokir oleh peramban. Izinkan pop-up lalu klik tombol masuk lagi.'
            )
          );
          return;
        }
        if (err?.type === 'popup_closed') {
          reject(new Error('Jendela masuk Google ditutup sebelum proses selesai.'));
          return;
        }
        reject(
          new Error(
            err?.message ||
              `Gagal membuka otorisasi Google pada domain ${window.location.hostname}.`
          )
        );
      },
    });

    tokenClient.requestAccessToken({ prompt: loginHint ? '' : 'select_account' });
  });

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!userInfoRes.ok) {
    throw new Error('Berhasil terhubung ke Google, namun gagal membaca profil alamat email Anda.');
  }

  const info = (await userInfoRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
    picture?: string;
  };

  const gisUser: AppAuthUser = {
    uid: info.sub || `google_${Date.now()}`,
    email: info.email || null,
    displayName: info.name || info.email || 'Pengguna Google',
    photoURL: info.picture || null,
  };

  cachedGisUser = gisUser;
  if (requestGmailScope) {
    cachedAccessToken = accessToken;
  }

  // Best-effort Firebase Auth session sync without blocking login
  try {
    await signInWithCredential(auth, GoogleAuthProvider.credential(null, accessToken));
  } catch {
    // Non-blocking: GIS session remains active
  }

  return {
    user: gisUser,
    accessToken: requestGmailScope ? accessToken : cachedAccessToken,
  };
}

export const initAuth = (
  onAuthSuccess?: (user: AppAuthUser, token: string | null) => void,
  onAuthFailure?: (user: AppAuthUser | null) => void
) => {
  void checkDomainAuthorizationAndPreloadGis();

  return onAuthStateChanged(auth, (user: User | null) => {
    if (cachedGisUser) {
      onAuthSuccess?.(cachedGisUser, cachedAccessToken);
      return;
    }

    if (user) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: AppAuthUser;
  accessToken: string | null;
}> => {
  try {
    isSigningIn = true;

    if (preferGisFallback && oAuthClientId) {
      return await signInWithGIS(false);
    }

    try {
      const result = await signInWithPopup(auth, basicGoogleProvider);
      cachedGisUser = null;
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : String(err);

      if (
        code === 'auth/unauthorized-domain' ||
        message.includes('auth/unauthorized-domain')
      ) {
        preferGisFallback = true;
        if (oAuthClientId) {
          return await signInWithGIS(false);
        }
        throw new Error(
          `Domain "${window.location.hostname}" belum terdaftar di Firebase Authorized Domains.`
        );
      }

      throw new Error(formatGoogleAuthError(err));
    }
  } finally {
    isSigningIn = false;
  }
};

export const authorizeGmailSend = async (
  loginHint?: string | null
): Promise<{ user: AppAuthUser; accessToken: string }> => {
  try {
    isSigningIn = true;

    if (preferGisFallback && oAuthClientId) {
      const gisRes = await signInWithGIS(true, loginHint);
      if (!gisRes.accessToken) {
        throw new Error('Izin pengiriman email Gmail tidak diterima.');
      }
      return { user: gisRes.user, accessToken: gisRes.accessToken };
    }

    gmailGoogleProvider.setCustomParameters({
      prompt: 'consent',
      ...(loginHint ? { login_hint: loginHint } : {}),
    });

    try {
      const result = await signInWithPopup(auth, gmailGoogleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error(
          'Izin pengiriman email Gmail tidak disetujui. Anda tetap dapat mengirim laporan lewat aplikasi email perangkat.'
        );
      }
      cachedAccessToken = credential.accessToken;
      cachedGisUser = null;
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : String(err);

      if (
        code === 'auth/unauthorized-domain' ||
        message.includes('auth/unauthorized-domain')
      ) {
        preferGisFallback = true;
        if (oAuthClientId) {
          const gisRes = await signInWithGIS(true, loginHint);
          if (!gisRes.accessToken) {
            throw new Error('Izin pengiriman email Gmail tidak diterima.');
          }
          return { user: gisRes.user, accessToken: gisRes.accessToken };
        }
      }

      throw new Error(formatGoogleAuthError(err));
    }
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  cachedGisUser = null;
  await signOut(auth);
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<boolean> {
  if (typeof window === 'undefined' || connectionTested) return true;
  connectionTested = true;
  if (!hasFirestoreDatabase) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Periksa konfigurasi Firebase: klien sedang offline.');
      return false;
    }
    return true;
  }
}
