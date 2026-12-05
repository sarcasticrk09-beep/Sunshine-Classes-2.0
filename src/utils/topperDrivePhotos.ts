import { Topper } from '../types';

export const TOPPER_DRIVE_FOLDER_ID = '1yIzq620gJZcBOjn7HySSfdOoJ7wK0lWI';
export const TOPPER_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${TOPPER_DRIVE_FOLDER_ID}?usp=sharing`;

export interface DriveTopperPhotoEntry {
  fileId: string;
  title: string;
  normalizedName: string;
  photoUrl: string;
}

export function buildDrivePhotoUrl(fileId: string, width = 800): string {
  const cleanId = fileId.trim();
  return `https://lh3.googleusercontent.com/d/${cleanId}=w${width}`;
}

export function normalizeTopperNameKey(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .split(/\s*[-–—|]\s*/)[0]
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDrivePhotoUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch?.[1]) {
    return buildDrivePhotoUrl(fileMatch[1]);
  }

  const idParamMatch = trimmed.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (idParamMatch?.[1]) {
    return buildDrivePhotoUrl(idParamMatch[1]);
  }

  return trimmed;
}

// Pre-mapped topper photo file IDs from the shared "Our Achievers" Google Drive folder
export const STATIC_DRIVE_TOPPER_FILE_IDS: Record<string, string> = {
  'adarsh gupta': '1B_iLc_kGp9cTcIBRGorTJJ8n24EbSwxQ',
  'alaukik mani bajpai': '153wyI--QMh-Yp4D8Kw_IVLSigRPx6yo0',
  'arpit singh': '1nr8RHSvLQvSEXvJ0AtS1xabZJaHWtkz0',
  'aryan yadav': '1w8c_CN9bt-FE_ESHOIdaSWpTK_qaKRmh',
  'ayushi raj': '15kdl7r63S_OO7wVvAkhOwTXEaUv7RxbO',
  'divy gupta': '1aFoEItZPp3zR5l5nv8LFGiJhwbig_E09',
  'divyanshu gupta': '1GMxnUDcCDhixwALdgcG9RgcMHjjUR-3e',
  'harshita mishra': '1JFJNOr-39O1EpPz2L7d3bpLfwGUfaepb',
  'kartikey mishra': '1VclkO5Y8g9j7SGbKyOPjfLWl3fUcNqid',
  'kaushlendra raj': '1DvXzIpGgSwQ0GgumxKk2QbW8wpw-hxO2',
  'sarthak vaish': '1R1jmLGWYQG42uA7hw64fK6FBeHUQpz7S',
  'sarthak yadav': '1x9WhIARF5yETDuHk2RBkLSqKqkS_fEIh',
  'swarnika rastogi': '1DqQQEwMmW6g6ZlyMpADIPd-pbqlLaJCE',
  'uday gupta': '13IxDlN9QslQU8k5WSzwIcxi74bubabSH',
  'zaina siddiqui': '19Kh-V9A4VVDRWW-f8k-PCq_CRDEm3m9K',
};

let liveDrivePhotoMapCache: Record<string, string> = {};

export function setLiveDrivePhotoMap(photoMap: Record<string, string>): void {
  if (!photoMap || typeof photoMap !== 'object') return;
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(photoMap)) {
    const normalizedKey = normalizeTopperNameKey(key);
    const normalizedUrl = normalizeDrivePhotoUrl(value);
    if (normalizedKey && normalizedUrl) {
      cleaned[normalizedKey] = normalizedUrl;
    }
  }
  liveDrivePhotoMapCache = { ...liveDrivePhotoMapCache, ...cleaned };
}

export function getDrivePhotoUrlByName(
  name: string,
  liveMap?: Record<string, string>
): string {
  const key = normalizeTopperNameKey(name);
  if (!key) return '';

  const mergedLive = liveMap ? { ...liveDrivePhotoMapCache, ...liveMap } : liveDrivePhotoMapCache;
  if (mergedLive[key]) {
    return normalizeDrivePhotoUrl(mergedLive[key]);
  }

  const staticFileId = STATIC_DRIVE_TOPPER_FILE_IDS[key];
  if (staticFileId) {
    return buildDrivePhotoUrl(staticFileId);
  }

  // Fallback partial match if full name includes extra middle/surname tokens
  for (const [entryKey, url] of Object.entries(mergedLive)) {
    if (entryKey && (entryKey.includes(key) || key.includes(entryKey))) {
      return normalizeDrivePhotoUrl(url);
    }
  }
  for (const [entryKey, fileId] of Object.entries(STATIC_DRIVE_TOPPER_FILE_IDS)) {
    if (entryKey && (entryKey.includes(key) || key.includes(entryKey))) {
      return buildDrivePhotoUrl(fileId);
    }
  }

  return '';
}

export function resolveTopperPhotoUrl(
  topper: Pick<Topper, 'name' | 'photoUrl' | 'img'>,
  liveMap?: Record<string, string>
): string {
  const existing = normalizeDrivePhotoUrl(topper.photoUrl || topper.img);
  if (existing) {
    return existing;
  }
  return getDrivePhotoUrlByName(topper.name || '', liveMap);
}

export function enrichToppersWithDrivePhotos(
  toppers: Topper[],
  liveMap?: Record<string, string>
): Topper[] {
  if (!Array.isArray(toppers)) return [];
  return toppers.map((topper) => {
    const resolved = resolveTopperPhotoUrl(topper, liveMap);
    if (!resolved) return topper;
    if (topper.photoUrl === resolved && topper.img === resolved) {
      return topper;
    }
    return {
      ...topper,
      photoUrl: resolved,
      img: resolved,
    };
  });
}

export async function fetchLiveDriveTopperPhotos(): Promise<Record<string, string>> {
  try {
    const response = await fetch('/api/drive/topper-photos', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return {};
    const payload = await response.json();
    const photoMap = payload?.photoMap;
    if (photoMap && typeof photoMap === 'object') {
      setLiveDrivePhotoMap(photoMap);
      return photoMap as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}
