import * as FileSystem from 'expo-file-system/legacy';
import { SourceFormat } from '../types/library';

export const ROOT_DIR = `${FileSystem.documentDirectory}conversorkindle/`;
export const BOOKS_DIR = `${ROOT_DIR}books/`;

export async function ensureRootDirs() {
  await ensureDir(ROOT_DIR);
  await ensureDir(BOOKS_DIR);
}

export async function ensureDir(path: string) {
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(path, { intermediates: true });
  }
}

export function bookDir(id: string) {
  return `${BOOKS_DIR}${id}/`;
}

export function pagesDir(id: string) {
  return `${bookDir(id)}pages/`;
}

export async function removeBookDir(id: string) {
  const dir = bookDir(id);
  const info = await FileSystem.getInfoAsync(dir);
  if (info.exists) {
    await FileSystem.deleteAsync(dir, { idempotent: true });
  }
}

export function getExtension(name: string): string {
  const match = /\.([a-zA-Z0-9]+)$/.exec(name.trim());
  return match ? match[1].toLowerCase() : '';
}

export function detectFormat(name: string): SourceFormat {
  const ext = getExtension(name);
  if (ext === 'pdf') return 'pdf';
  if (ext === 'epub') return 'epub';
  if (ext === 'cbz' || ext === 'zip') return 'cbz';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  return 'unknown';
}

/**
 * Extracts the true leaf file name out of a Storage Access Framework URI.
 * SAF encodes sub-folders inside the document id as `%2F` (not a literal
 * `/`), so a naive `uri.split('/').pop()` followed by `decodeURIComponent`
 * turns those into real slashes and silently produces a nested path like
 * "Download/My Folder/file.cbz" instead of just "file.cbz".
 */
export function safLeafName(uri: string): string {
  const segments = uri.split(/\/|%2f/i);
  const leaf = segments[segments.length - 1] || uri;
  try {
    return decodeURIComponent(leaf);
  } catch {
    return leaf;
  }
}

export function sanitizeFileName(name: string): string {
  const trimmed = name.trim().replace(/[\\/:*?"<>|]+/g, '-');
  return trimmed.length > 0 ? trimmed : 'Sem titulo';
}

export function stripExtension(name: string): string {
  return name.replace(/\.[a-zA-Z0-9]+$/, '');
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** Natural sort so "page2.jpg" comes before "page10.jpg". */
export function naturalCompare(a: string, b: string): number {
  const chunk = (s: string) => s.match(/(\d+|\D+)/g) ?? [s];
  const ca = chunk(a);
  const cb = chunk(b);
  const len = Math.max(ca.length, cb.length);
  for (let i = 0; i < len; i += 1) {
    const pa = ca[i] ?? '';
    const pb = cb[i] ?? '';
    const na = Number(pa);
    const nb = Number(pb);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      if (na !== nb) return na - nb;
    } else if (pa !== pb) {
      return pa < pb ? -1 : 1;
    }
  }
  return 0;
}

export async function getFileSize(uri: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(uri);
  return info.exists && 'size' in info ? info.size ?? 0 : 0;
}
