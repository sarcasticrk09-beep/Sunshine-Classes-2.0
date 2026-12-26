import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import {
  SEED_USERS,
  SEED_STUDENTS,
  SEED_TEACHERS,
  SEED_BATCHES,
  SEED_CLASSES,
  SEED_COURSES,
  SEED_STUDENT_SUBSCRIPTIONS,
  SEED_SUBSCRIPTION_PAYMENTS,
  SEED_SUBSCRIPTION_RECEIPTS,
  SEED_ADMISSIONS,
  SEED_STUDY_MATERIALS,
  SEED_FEE_STATUS,
  SEED_FEE_RECEIPTS,
  SEED_TESTS,
  SEED_STUDENT_MARKS,
  SEED_HOMEWORK,
  SEED_HOMEWORK_SUBMISSIONS,
  SEED_BLOGS,
  SEED_TOPPERS,
  SEED_FOUNDERS,
  SEED_NOTIFICATIONS
} from '../../data';

const isStaging = process.env.APP_ENV === 'staging';
const PROD_PROJECT_REF = 'nqxthuycvltpuptejjot';

const supabaseUrl = isStaging
  ? (process.env.STAGING_SUPABASE_URL || 'https://placeholder-staging.supabase.co')
  : (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://placeholder.supabase.co');
const supabaseKey = isStaging
  ? (process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.STAGING_SUPABASE_ANON_KEY || 'placeholder-staging-key')
  : (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'placeholder-key');

if (isStaging && supabaseUrl.includes(PROD_PROJECT_REF)) {
  throw new Error('CRITICAL SECURITY VIOLATION: Server attempted to connect to PRODUCTION in staging mode!');
}

export const isServerSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseKey &&
  !supabaseUrl.includes('placeholder') &&
  !supabaseKey.includes('placeholder')
);

export const serverSupabaseUrl = supabaseUrl;
export const serverSupabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

// In-memory backing cache for fast access & offline resilience, pre-seeded with institute data
export const memoryStore: Record<string, Record<string, any>> = {
  users: Object.fromEntries(SEED_USERS.map(u => [u.id, u])),
  students: Object.fromEntries(SEED_STUDENTS.map(s => [s.id, s])),
  teachers: Object.fromEntries(SEED_TEACHERS.map(t => [t.id, t])),
  batches: Object.fromEntries(SEED_BATCHES.map(b => [b.id, b])),
  classes: Object.fromEntries(SEED_CLASSES.map(c => [c.id, c])),
  courses: Object.fromEntries(SEED_COURSES.map(c => [c.id, c])),
  subscriptions: Object.fromEntries(SEED_STUDENT_SUBSCRIPTIONS.map(s => [s.id, s])),
  payments: Object.fromEntries(SEED_SUBSCRIPTION_PAYMENTS.map(p => [p.id, p])),
  receipts: Object.fromEntries(SEED_SUBSCRIPTION_RECEIPTS.map(r => [r.id, r])),
  admissions: Object.fromEntries(SEED_ADMISSIONS.map(a => [a.id, a])),
  study_materials: Object.fromEntries(SEED_STUDY_MATERIALS.map(m => [m.id, m])),
  fee_statuses: Object.fromEntries(SEED_FEE_STATUS.map(f => [f.id, f])),
  fee_receipts: Object.fromEntries(SEED_FEE_RECEIPTS.map(r => [r.id, r])),
  tests: Object.fromEntries(SEED_TESTS.map(t => [t.id, t])),
  student_marks: Object.fromEntries(SEED_STUDENT_MARKS.map(m => [m.id, m])),
  homework: Object.fromEntries(SEED_HOMEWORK.map(h => [h.id, h])),
  submissions: Object.fromEntries(SEED_HOMEWORK_SUBMISSIONS.map(s => [s.id, s])),
  blogs: Object.fromEntries(SEED_BLOGS.map(b => [b.id, b])),
  toppers: Object.fromEntries(SEED_TOPPERS.map(t => [t.id, t])),
  founders: Object.fromEntries(SEED_FOUNDERS.map(f => [f.id, f])),
  notifications: Object.fromEntries(SEED_NOTIFICATIONS.map(n => [n.id, n])),
  audit_logs: {},
  attendance: {}
};

export const adminDb = {
  collection: (colName: string) => collection(null, colName),
  runTransaction: (fn: any) => runTransaction(null, fn)
};

export function getAdminDb() {
  return adminDb;
}

export function getAdminAuth() {
  return {
    async getUserByEmail(email: string) {
      try {
        const { data, error } = await serverSupabase.auth.admin.listUsers();
        if (!error && data?.users) {
          const found = (data.users as any[]).find((u: any) => u.email === email);
          if (found) return { uid: found.id, email: found.email, displayName: found.user_metadata?.name };
        }
      } catch (e) {}
      
      const err: any = new Error('User not found');
      err.code = 'auth/user-not-found';
      throw err;
    },
    async createUser(params: { email: string; password?: string; displayName?: string; emailVerified?: boolean }) {
      try {
        const strongFallback = `Sc!${crypto.randomBytes(6).toString('hex')}A9`;
        const { data, error } = await serverSupabase.auth.admin.createUser({
          email: params.email,
          password: params.password || strongFallback,
          user_metadata: { name: params.displayName },
          email_confirm: true
        });
        if (!error && data?.user) {
          return { uid: data.user.id, email: data.user.email, displayName: params.displayName };
        }
      } catch (e) {}
      const fallbackId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      return { uid: fallbackId, email: params.email, displayName: params.displayName };
    },
    async updateUser(uid: string, params: any) {
      try {
        await serverSupabase.auth.admin.updateUserById(uid, {
          email: params.email,
          password: params.password,
          user_metadata: params.displayName ? { name: params.displayName } : undefined
        });
      } catch (e) {}
      return { uid };
    },
    async deleteUser(uid: string) {
      try {
        await serverSupabase.auth.admin.deleteUser(uid);
      } catch (e) {}
      return true;
    }
  };
}

export class AdminDocRefAdapter {
  constructor(public colName: string, public docId: string) {}
  get id() { return this.docId; }
  get path() { return `${this.colName}/${this.docId}`; }

  async get(): Promise<AdminDocSnapAdapter> {
    return await getDoc(this);
  }

  async set(data: any, options?: { merge?: boolean }): Promise<void> {
    return await setDoc(this, data, options);
  }

  async update(data: any): Promise<void> {
    return await updateDoc(this, data);
  }

  async delete(): Promise<void> {
    return await deleteDoc(this);
  }
}

export class AdminDocSnapAdapter {
  public id: string;
  constructor(public existsVal: boolean, public dataVal: any, idVal?: string) {
    this.id = idVal || dataVal?.id || '';
  }
  exists(): boolean { return this.existsVal; }
  data(): any { return this.dataVal; }
}

export function doc(dbAny: any, collectionName: string, documentId: string): any {
  return new AdminDocRefAdapter(collectionName, documentId);
}

export function collection(dbAny: any, collectionName: string): any {
  return {
    id: collectionName,
    colName: collectionName,
    doc: (id: string) => new AdminDocRefAdapter(collectionName, id),
    get: async () => getDocs({ colName: collectionName }),
    where: () => ({
      get: async () => getDocs({ colName: collectionName })
    })
  };
}

const MISSING_TABLE_RETRY_MS = 5 * 60 * 1000;
const missingTablesCache = new Map<string, number>();

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error?.code || '');
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('in the schema cache') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

function isTableTemporarilySkipped(col: string): boolean {
  const recordedAt = missingTablesCache.get(col);
  if (!recordedAt) return false;
  if (Date.now() - recordedAt > MISSING_TABLE_RETRY_MS) {
    missingTablesCache.delete(col);
    return false;
  }
  return true;
}

function markTableMissing(col: string): void {
  if (!missingTablesCache.has(col)) {
    console.warn(
      `[db] Supabase table "public.${col}" is not in the schema cache (PGRST205). ` +
        `Continuing with server memory/private store; run supabase/production_fix_permissions_and_schema.sql and reload schema cache to enable cloud sync for "${col}".`
    );
  }
  missingTablesCache.set(col, Date.now());
}

export async function getDoc(docRef: any): Promise<any> {
  const ref = docRef as AdminDocRefAdapter;
  const col = ref.colName;
  const id = ref.docId;

  // Check memory store
  if (memoryStore[col] && memoryStore[col][id]) {
    return new AdminDocSnapAdapter(true, memoryStore[col][id]);
  }

  // Fallback for students: lookup by rollNo or studentId if not found by primary key
  if (col === 'students' && memoryStore[col]) {
    const studentMatch = Object.values(memoryStore[col]).find((s: any) => 
      s.id === id || s.rollNo === id || s.rollNumber === id || s.studentId === id
    );
    if (studentMatch) {
      return new AdminDocSnapAdapter(true, studentMatch, studentMatch.id);
    }
  }

  if (!isServerSupabaseConfigured || isTableTemporarilySkipped(col)) {
    return new AdminDocSnapAdapter(false, null);
  }

  // Attempt Supabase query
  try {
    const { data, error } = await serverSupabase.from(col).select('*').eq('id', id).maybeSingle();
    if (error && isMissingTableError(error)) {
      markTableMissing(col);
      return new AdminDocSnapAdapter(false, null);
    }
    if (!error && data) {
      if (!memoryStore[col]) memoryStore[col] = {};
      memoryStore[col][id] = data;
      return new AdminDocSnapAdapter(true, data);
    }
  } catch (e) {
    // Ignore error
  }

  return new AdminDocSnapAdapter(false, null);
}

export async function getDocs(colRefAny: any): Promise<any> {
  const col = colRefAny.colName || (colRefAny.rawRef ? colRefAny.rawRef.id : 'default');

  if (isServerSupabaseConfigured && !isTableTemporarilySkipped(col)) {
    try {
      const { data, error } = await serverSupabase.from(col).select('*');
      if (error && isMissingTableError(error)) {
        markTableMissing(col);
      } else if (!error && data) {
        if (!memoryStore[col]) memoryStore[col] = {};
        data.forEach((item: any) => {
          memoryStore[col][item.id] = item;
        });
        // Ensure all baseline seeded items in memoryStore for this collection are preserved alongside database rows
        const mergedMap: Record<string, any> = { ...(memoryStore[col] || {}) };
        data.forEach((item: any) => {
          mergedMap[item.id] = item;
        });
        const allItems = Object.values(mergedMap);
        return {
          empty: allItems.length === 0,
          docs: allItems.map((item: any) => ({
            id: item.id,
            data: () => item,
            exists: () => true
          }))
        };
      }
    } catch (e) {
      // Fall back to memory
    }
  }

  const colItems = memoryStore[col] ? Object.values(memoryStore[col]) : [];
  return {
    empty: colItems.length === 0,
    docs: colItems.map((item: any) => ({
      id: item.id,
      data: () => item,
      exists: () => true
    }))
  };
}

export async function setDoc(docRef: any, data: any, options?: { merge?: boolean }): Promise<void> {
  const ref = docRef as AdminDocRefAdapter;
  const col = ref.colName;
  const id = ref.docId;

  if (!memoryStore[col]) memoryStore[col] = {};
  const current = memoryStore[col][id] || {};
  const merged = (options && options.merge) ? { ...current, ...data, id } : { ...data, id };
  memoryStore[col][id] = merged;

  if (!isServerSupabaseConfigured || isTableTemporarilySkipped(col)) {
    return;
  }

  try {
    const { error } = await serverSupabase.from(col).upsert(merged);
    if (error) {
      if (isMissingTableError(error)) {
        markTableMissing(col);
      } else {
        console.warn(`[db.setDoc] Cloud write failed for ${col}/${id}:`, error.message);
      }
    }
  } catch (e: any) {
    if (isMissingTableError(e)) {
      markTableMissing(col);
    } else {
      console.warn(`[db.setDoc] Cloud write exception for ${col}/${id}:`, e?.message || e);
    }
  }
}

export async function deleteDoc(docRef: any): Promise<void> {
  const ref = docRef as AdminDocRefAdapter;
  const col = ref.colName;
  const id = ref.docId;

  if (memoryStore[col]) {
    delete memoryStore[col][id];
  }

  if (!isServerSupabaseConfigured || isTableTemporarilySkipped(col)) {
    return;
  }

  try {
    const { error } = await serverSupabase.from(col).delete().eq('id', id);
    if (error) {
      if (isMissingTableError(error)) {
        markTableMissing(col);
      } else {
        console.warn(`[db.deleteDoc] Cloud delete failed for ${col}/${id}:`, error.message);
      }
    }
  } catch (e: any) {
    if (isMissingTableError(e)) {
      markTableMissing(col);
    } else {
      console.warn(`[db.deleteDoc] Cloud delete exception for ${col}/${id}:`, e?.message || e);
    }
  }
}

export async function updateDoc(docRef: any, data: any): Promise<void> {
  return setDoc(docRef, data, { merge: true });
}

export function query(colRef: any, ...queryConstraints: any[]): any {
  return {
    colName: colRef?.colName || 'students',
    constraints: queryConstraints
  };
}

export function where(field: string, op: string, value: any): any {
  return { field, op, value };
}

export function limit(num: number): any {
  return { limit: num };
}

export async function getCountFromServer(queryRef: any): Promise<any> {
  const col = queryRef?.colName || 'students';
  const memCount = memoryStore[col] ? Object.keys(memoryStore[col]).length : 0;
  try {
    const { count, error } = await serverSupabase.from(col).select('*', { count: 'exact', head: true });
    if (!error && typeof count === 'number') {
      return { data: () => ({ count: Math.max(count, memCount) }) };
    }
  } catch (e) {}
  return { data: () => ({ count: memCount }) };
}

export async function runTransaction(dbAny: any, updateFunction: (transaction: any) => Promise<any>): Promise<any> {
  const txAdapter = {
    async get(docRef: any) {
      return await getDoc(docRef);
    },
    async set(docRef: any, data: any, options?: { merge?: boolean }) {
      await setDoc(docRef, data, options);
      return txAdapter;
    },
    async update(docRef: any, data: any) {
      await setDoc(docRef, data, { merge: true });
      return txAdapter;
    },
    async delete(docRef: any) {
      await deleteDoc(docRef);
      return txAdapter;
    }
  };
  return await updateFunction(txAdapter);
}
