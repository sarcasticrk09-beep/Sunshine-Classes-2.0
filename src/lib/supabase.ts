import { createClient } from '@supabase/supabase-js';
import { SyncService } from '../services/SyncService';

const metaEnv = (import.meta as any).env || {};

const isStaging = metaEnv.VITE_APP_ENV === 'staging' || metaEnv.MODE === 'staging';

// Check environment variables first, then localStorage for runtime configurability
const envUrl = isStaging
  ? (metaEnv.VITE_STAGING_SUPABASE_URL || '')
  : (metaEnv.VITE_SUPABASE_URL || '');
const envAnonKey = isStaging
  ? (metaEnv.VITE_STAGING_SUPABASE_ANON_KEY || '')
  : (metaEnv.VITE_SUPABASE_ANON_KEY || '');

const localUrl = typeof window !== 'undefined' ? (sessionStorage.getItem(isStaging ? 'sunshine_staging_supabase_url' : 'sunshine_supabase_url') || localStorage.getItem(isStaging ? 'sunshine_staging_supabase_url' : 'sunshine_supabase_url') || '') : '';
const localAnonKey = typeof window !== 'undefined' ? (sessionStorage.getItem(isStaging ? 'sunshine_staging_supabase_anon_key' : 'sunshine_supabase_anon_key') || localStorage.getItem(isStaging ? 'sunshine_staging_supabase_anon_key' : 'sunshine_supabase_anon_key') || '') : '';

function isPlaceholderValue(value: string): boolean {
  const v = (value || '').trim().toLowerCase();
  if (!v) return true;
  return (
    v.includes('your-project') ||
    v.includes('your-staging-project') ||
    v.includes('your-anon') ||
    v.includes('your-staging-anon') ||
    v.includes('placeholder') ||
    v === 'undefined' ||
    v === 'null'
  );
}

const cleanEnvUrl = isPlaceholderValue(envUrl) ? '' : envUrl;
const cleanEnvAnonKey = isPlaceholderValue(envAnonKey) ? '' : envAnonKey;
const cleanLocalUrl = isPlaceholderValue(localUrl) ? '' : localUrl;
const cleanLocalAnonKey = isPlaceholderValue(localAnonKey) ? '' : localAnonKey;

const PROD_PROJECT_REF = 'nqxthuycvltpuptejjot';

let finalUrl = cleanEnvUrl || cleanLocalUrl;
let finalAnonKey = cleanEnvAnonKey || cleanLocalAnonKey;

// Ensure production environment always targets the authoritative production project
if (!isStaging && cleanEnvUrl) {
  finalUrl = cleanEnvUrl;
  finalAnonKey = cleanEnvAnonKey;
  if (typeof window !== 'undefined' && cleanLocalUrl && cleanLocalUrl.includes('rhscrvrgtcsotakdyswx')) {
    sessionStorage.setItem('sunshine_supabase_url', cleanEnvUrl);
    localStorage.removeItem('sunshine_supabase_anon_key');
  }
}

// Strict safety isolation: In staging mode, never touch production project reference
if (isStaging && finalUrl.includes(PROD_PROJECT_REF)) {
  console.warn('[Supabase Client Safety] Detected production project reference in staging mode. Enforcing dedicated staging Supabase URL.');
  finalUrl = isPlaceholderValue(metaEnv.VITE_STAGING_SUPABASE_URL || '') ? '' : metaEnv.VITE_STAGING_SUPABASE_URL;
  finalAnonKey = isPlaceholderValue(metaEnv.VITE_STAGING_SUPABASE_ANON_KEY || '') ? '' : metaEnv.VITE_STAGING_SUPABASE_ANON_KEY;
}

export const supabaseUrl = finalUrl;
export const supabaseAnonKey = finalAnonKey;

export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

export function getSupabaseConfigStatus() {
  return {
    environment: isStaging ? 'staging' : 'production',
    configured: isSupabaseConfigured,
    hasUrl: Boolean(supabaseUrl),
    hasAnonKey: Boolean(supabaseAnonKey),
    urlSource: cleanEnvUrl ? 'env' : cleanLocalUrl ? 'storage' : 'missing',
    keySource: cleanEnvAnonKey ? 'env' : cleanLocalAnonKey ? 'storage' : 'missing',
  };
}

// ============================================================================
// Cookie and Token Session Helpers
// ============================================================================

function isSecureContext(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.protocol === 'https:';
}

export function setAuthCookie(name: string, value: string, days: number = 7): void {
  if (typeof document === 'undefined') return;
  const isSecure = isSecureContext();
  const maxAge = value ? days * 24 * 60 * 60 : 0;
  const secureFlag = isSecure ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
}

export function getAuthCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

export function clearAuthCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const isSecure = isSecureContext();
  const secureFlag = isSecure ? '; Secure' : '';
  document.cookie = `${name}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureFlag}`;
}

// In-memory token storage (never persist bearer tokens in localStorage/sessionStorage)
let cachedIdToken: string | null = null;
let cachedAccessToken: string | null = null;

function purgeLegacyStoredTokens(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem('sunshine_access_token');
    localStorage.removeItem('sunshine_access_token');
    localStorage.removeItem('sunshine_custom_passwords');
    localStorage.removeItem('sunshine_reset_codes');
  } catch {
    // Ignore storage access errors
  }
}

export const getCachedIdToken = (): string | null => {
  return cachedIdToken;
};

export const setCachedIdToken = (token: string | null): void => {
  cachedIdToken = token;
  if (!token) {
    cachedAccessToken = null;
    purgeLegacyStoredTokens();
    clearAuthCookie('sunshine_token');
  } else {
    purgeLegacyStoredTokens();
  }
};

export const getCachedAccessToken = (): string | null => cachedAccessToken || cachedIdToken;
export const setCachedAccessToken = (token: string | null): void => {
  cachedAccessToken = token;
  setCachedIdToken(token);
};
export const clearCachedAccessToken = (): void => {
  cachedAccessToken = null;
  setCachedIdToken(null);
};

// ============================================================================
// Supabase Client Initialization
// ============================================================================

let supabaseClient: any = null;

if (isSupabaseConfigured) {
  try {
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    console.log('[Supabase Client] Supabase client initialized.');

    // Synchronize initial session token
    supabaseClient.auth.getSession().then(({ data }: any) => {
      if (data?.session?.access_token) {
        setCachedIdToken(data.session.access_token);
      }
    }).catch(() => {});

    // Listen to token changes
    supabaseClient.auth.onAuthStateChange((event: string, session: any) => {
      if (session?.access_token) {
        setCachedIdToken(session.access_token);
      } else if (event === 'SIGNED_OUT') {
        setCachedIdToken(null);
      }
    });
  } catch (error) {
    console.error('[Supabase Client] Failed to initialize Supabase client:', error);
  }
} else {
  console.warn(
    '[Supabase Client] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not configured yet. ' +
    'Please configure Supabase variables in .env or the Admin Settings to connect your live database.'
  );

  // Provide a graceful Proxy fallback so calls don't crash when Supabase is initializing
  supabaseClient = new Proxy({} as any, {
    get: (target, prop) => {
      if (prop === 'auth') {
        return {
          getSession: async () => ({ data: { session: null }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
          signInWithPassword: async () => ({ data: { user: null, session: null }, error: new Error('Supabase is not configured. Please set your Supabase URL & Anon Key in settings.') }),
          signUp: async () => ({ data: { user: null, session: null }, error: new Error('Supabase is not configured.') }),
          signOut: async () => ({ error: null }),
          updateUser: async () => ({ data: { user: null }, error: new Error('Supabase is not configured.') }),
          getUser: async () => ({ data: { user: null }, error: null }),
          signInWithOAuth: async () => ({ data: null, error: new Error('Supabase OAuth is not configured.') })
        };
      }
      if (prop === 'storage') {
        return {
          from: (_bucket: string) => ({
            upload: async () => ({ data: null, error: new Error('Supabase Storage is not configured.') }),
            getPublicUrl: (path: string) => ({ data: { publicUrl: path } }),
            download: async () => ({ data: null, error: new Error('Supabase Storage is not configured.') }),
            remove: async () => ({ data: null, error: null }),
            list: async () => ({ data: [], error: null })
          })
        };
      }

      return (...args: any[]) => {
        return {
          select: () => ({
            eq: () => ({ single: async () => ({ data: null, error: null }), maybeSingle: async () => ({ data: null, error: null }) }),
            single: async () => ({ data: null, error: null }),
            maybeSingle: async () => ({ data: null, error: null }),
            order: () => ({ limit: async () => ({ data: [], error: null }) }),
            then: (resolve: any) => resolve({ data: [], error: null })
          }),
          insert: () => ({ select: () => ({ single: async () => ({ data: args[0], error: null }) }), then: (resolve: any) => resolve({ data: args[0], error: null }) }),
          upsert: () => ({ select: () => ({ single: async () => ({ data: args[0], error: null }) }), then: (resolve: any) => resolve({ data: args[0], error: null }) }),
          update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: args[0], error: null }) }), then: (resolve: any) => resolve({ data: args[0], error: null }) }) }),
          delete: () => ({ eq: async () => ({ data: null, error: null }) }),
        };
      };
    }
  });
}

export const supabase = supabaseClient;

// ============================================================================
// Supabase Authentication Wrappers & Compatibility Handlers
// ============================================================================

export const browserLocalPersistence = 'LOCAL';
export const browserSessionPersistence = 'SESSION';
export const inMemoryPersistence = 'NONE';
export const indexedDBLocalPersistence = 'INDEXEDDB';

let currentPersistenceMode: string = browserLocalPersistence;

export async function setPersistence(_authObj: any, persistence: string): Promise<void> {
  currentPersistenceMode = persistence;
  if (typeof window !== 'undefined' && persistence === browserSessionPersistence) {
    localStorage.removeItem('sunshine_access_token');
  }
}

type AuthStateListener = (user: any) => void;
const authListeners: Set<AuthStateListener> = new Set();

export function onAuthStateChanged(_authObj: any, callback: AuthStateListener): () => void {
  authListeners.add(callback);
  if (typeof window !== 'undefined') {
    try {
      const activeSession = sessionStorage.getItem('sunshine_active_session') || localStorage.getItem('sunshine_active_session');
      if (activeSession) {
        const parsed = JSON.parse(activeSession);
        callback(parsed?.user || null);
      } else {
        callback(null);
      }
    } catch {
      callback(null);
    }
  }
  return () => {
    authListeners.delete(callback);
  };
}

export function notifyAuthStateChange(user: any): void {
  authListeners.forEach((listener) => {
    try {
      listener(user);
    } catch (e) {
      console.warn('[Supabase Auth] Listener callback error:', e);
    }
  });
}

export const auth = {
  currentUser: null as any,
  signOut: async () => {
    clearCachedAccessToken();
    notifyAuthStateChange(null);
    try {
      await supabase.auth.signOut();
    } catch (e) {}
  }
};

export function getAuth() {
  return auth;
}

export const db = {} as any;

export async function googleSignIn(): Promise<any> {
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: redirectTo ? { redirectTo } : undefined,
  });
  if (error) throw error;
  return data;
}

export async function googleSignInForGmail(): Promise<{ user: { email?: string }; accessToken: string }> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly'
    }
  });
  if (error) throw error;
  const token = (data as any)?.session?.provider_token || (data as any)?.session?.access_token || '';
  const email = (data as any)?.session?.user?.email || '';
  if (token) {
    setCachedAccessToken(token);
  }
  return { user: { email }, accessToken: token };
}

// ============================================================================
// Supabase Unified Storage Operations
// ============================================================================

export interface SupabaseStorageUploadOptions {
  bucket?: string;
  folder?: string;
  upsert?: boolean;
  contentType?: string;
}

export interface SupabaseStorageUploadResult {
  url: string;
  path: string;
  bucket: string;
  name: string;
  size?: number;
  type?: string;
}

const DEFAULT_STORAGE_BUCKET = 'sunshine-media';

/**
 * Upload a file, image, or document to Supabase Storage
 */
export async function uploadToSupabaseStorage(
  file: File | Blob,
  fileName: string,
  options: SupabaseStorageUploadOptions = {}
): Promise<SupabaseStorageUploadResult> {
  const bucket = options.bucket || DEFAULT_STORAGE_BUCKET;
  const folder = options.folder ? `${options.folder.replace(/\/+$/, '')}/` : '';
  const cleanName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${folder}${Date.now()}_${cleanName}`;

  // 1. First try server-side compressed upload endpoint (authoritative, compression-enabled)
  try {
    const base64Promise = new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const fileBase64 = await base64Promise;
    const uploadHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
    const authToken = getCachedAccessToken();
    if (authToken) uploadHeaders['Authorization'] = `Bearer ${authToken}`;
    const response = await fetch('/api/storage/upload', {
      method: 'POST',
      credentials: 'include',
      headers: uploadHeaders,
      body: JSON.stringify({
        fileBase64,
        fileName,
        contentType: options.contentType || (file instanceof File ? file.type : 'application/octet-stream'),
        folder: options.folder || '',
        bucket
      })
    });

    if (response.ok) {
      const result = await response.json();
      if (result.success && result.url) {
        return {
          url: result.url,
          path: result.path || filePath,
          bucket: result.bucket || bucket,
          name: result.name || cleanName,
          size: result.size || (file as any).size,
          type: (file as any).type
        };
      }
    }
  } catch (apiErr: any) {
    console.warn('[Storage Pipeline] Server upload proxy bypassed to direct Supabase client:', apiErr.message);
  }

  // 2. Direct Supabase Storage client attempt
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.storage.from(bucket).upload(filePath, file, {
        upsert: options.upsert !== undefined ? options.upsert : true,
        contentType: options.contentType || (file instanceof File ? file.type : 'application/octet-stream')
      });

      if (error) {
        console.warn(`[Supabase Storage] Direct upload error to bucket "${bucket}":`, error.message);
        throw error;
      }

      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(data?.path || filePath);
      return {
        url: urlData.publicUrl,
        path: data?.path || filePath,
        bucket,
        name: cleanName,
        size: (file as any).size,
        type: (file as any).type
      };
    } catch (e: any) {
      console.warn('[Supabase Storage] Direct upload failed, falling back to base64 DataURL:', e.message);
    }
  }

  // Graceful fallback to DataURL for offline / unconfigured environments
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      resolve({
        url: dataUrl,
        path: filePath,
        bucket,
        name: cleanName,
        size: (file as any).size,
        type: (file as any).type
      });
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Retrieve public URL for a file in Supabase Storage
 */
export function getSupabaseStoragePublicUrl(path: string, bucket: string = DEFAULT_STORAGE_BUCKET): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  if (!isSupabaseConfigured) return path;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data?.publicUrl || path;
}

/**
 * Delete a file from Supabase Storage
 */
export async function deleteFromSupabaseStorage(path: string, bucket: string = DEFAULT_STORAGE_BUCKET): Promise<boolean> {
  if (!isSupabaseConfigured || !path) return true;
  try {
    const { error } = await supabase.storage.from(bucket).remove([path]);
    return !error;
  } catch (e) {
    console.warn('[Supabase Storage] Delete error:', e);
    return false;
  }
}

/**
 * List files in a Supabase Storage bucket/folder
 */
export async function listSupabaseStorageFiles(folder: string = '', bucket: string = DEFAULT_STORAGE_BUCKET): Promise<any[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase.storage.from(bucket).list(folder);
    if (error) throw error;
    return data || [];
  } catch (e) {
    console.warn('[Supabase Storage] List error:', e);
    return [];
  }
}

// ============================================================================
// Generic Document & Collection Persistence Helpers via SyncService
// ============================================================================

export async function fetchCollection<T>(collectionName: string): Promise<T[]> {
  return await SyncService.list<T>(collectionName);
}

export async function saveDocument(collectionName: string, id: string, data: any): Promise<void> {
  await SyncService.set(collectionName, id, data, { merge: true });
}

export async function addDocument(collectionName: string, data: any): Promise<string> {
  const newId = data.id || `doc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
  await SyncService.set(collectionName, newId, { ...data, id: newId });
  return newId;
}

export async function seedDatabaseIfEmpty(
  collectionName: string, 
  seedData: any[]
): Promise<boolean> {
  try {
    const list = await SyncService.list(collectionName);
    if (list.length === 0 && seedData.length > 0) {
      for (const item of seedData) {
        const id = item.id || `seed-${Math.random().toString(36).substr(2, 9)}`;
        await SyncService.set(collectionName, id, item);
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error(`Error seeding collection ${collectionName}:`, error);
    return false;
  }
}

