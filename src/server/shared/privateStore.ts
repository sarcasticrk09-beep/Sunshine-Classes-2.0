/**
 * Server-private durable JSON persistence for sensitive records
 * (admissions, enquiries, callbacks, support tickets, store orders).
 * Stored outside /public so records are never exposed as static files.
 */

import fs from 'fs';
import path from 'path';

const PRIVATE_DATA_DIR = path.join(process.cwd(), 'data_private');

function ensurePrivateDir(): void {
  if (!fs.existsSync(PRIVATE_DATA_DIR)) {
    fs.mkdirSync(PRIVATE_DATA_DIR, { recursive: true });
  }
}

function getCollectionFilePath(collectionName: string): string {
  const safeName = String(collectionName || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const resolved = path.resolve(PRIVATE_DATA_DIR, `${safeName}.json`);
  if (!resolved.startsWith(path.resolve(PRIVATE_DATA_DIR) + path.sep)) {
    throw new Error('Invalid collection path.');
  }
  return resolved;
}

export function readPrivateCollection<T = Record<string, any>>(collectionName: string): T[] {
  try {
    ensurePrivateDir();
    const filePath = getCollectionFilePath(collectionName);
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as T[];
    if (parsed && Array.isArray(parsed.items)) return parsed.items as T[];
    return [];
  } catch (err) {
    console.warn(`[privateStore] Failed reading ${collectionName}:`, (err as Error)?.message);
    return [];
  }
}

export function writePrivateCollection<T = Record<string, any>>(collectionName: string, items: T[]): void {
  ensurePrivateDir();
  const filePath = getCollectionFilePath(collectionName);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2);
  fs.writeFileSync(tmpPath, payload, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function upsertPrivateItem<T extends { id: string }>(
  collectionName: string,
  item: T,
  maxItems = 1000
): T[] {
  const current = readPrivateCollection<T>(collectionName);
  const idx = current.findIndex((existing) => existing && existing.id === item.id);
  if (idx !== -1) {
    current[idx] = { ...current[idx], ...item };
  } else {
    current.unshift(item);
  }
  const trimmed = current.length > maxItems ? current.slice(0, maxItems) : current;
  writePrivateCollection(collectionName, trimmed);
  return trimmed;
}

export function deletePrivateItem(collectionName: string, id: string): boolean {
  const current = readPrivateCollection<{ id: string }>(collectionName);
  const next = current.filter((item) => item && item.id !== id);
  if (next.length === current.length) return false;
  writePrivateCollection(collectionName, next);
  return true;
}
