import type { AdminItem, Item, ItemType, MatchResult } from '../types';
import { MAX_BASE64_LENGTH, MAX_IMAGE_DIMENSION, STOP_WORDS } from './constants';

export function normalizeStudentId(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function isAdminShortcutId(raw: string): boolean {
  const sid = normalizeStudentId(raw);
  return sid === 'ADMIN' || sid.startsWith('ADMIN');
}

/**
 * Accepts 24BT, 25BT, or 26BT followed by 3 or 4 digits (not all zeros),
 * ignoring spaces and case.
 */
export function isValidStudentId(raw: string): boolean {
  const sid = normalizeStudentId(raw);
  if (!/^(24|25|26)BT\d{3,4}$/.test(sid)) return false;
  const digits = sid.slice(4);
  return !/^0+$/.test(digits);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.trim();
  return cleaned === '' || /^\d{10}$/.test(cleaned);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function sanitizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function toDateInputValue(rawDate: string): string {
  const s = String(rawDate || '').trim();
  if (!s) return '';
  const exact = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (exact) return exact[1];
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayDateValue(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(rawDate: string): string {
  const normalized = toDateInputValue(rawDate);
  if (!normalized) return 'Date unavailable';
  const [y, m, d] = normalized.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return rawDate;
  return dt.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function timeAgo(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Recently';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  const diffYr = Math.floor(diffMo / 12);
  return `${diffYr}y ago`;
}

function tokenizeTitle(title: string): string[] {
  return Array.from(
    new Set(
      title
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w)),
    ),
  );
}

/**
 * Possible matches: opposite type, same category, status open.
 * Score: same location = +2, each shared title word = +1.
 * Returns top 3 with score > 0.
 */
export function findPossibleMatches(
  items: Item[],
  target: {
    id?: string;
    type: ItemType;
    category: string;
    location: string;
    title: string;
  },
): MatchResult[] {
  const oppositeType: ItemType = target.type === 'lost' ? 'found' : 'lost';
  const targetWords = tokenizeTitle(target.title);
  const targetCategory = target.category.trim().toLowerCase();
  const targetLocation = target.location.trim().toLowerCase();

  if (!targetCategory) return [];

  const results: MatchResult[] = [];
  for (const item of items) {
    if (target.id && item.id === target.id) continue;
    if (item.status !== 'open') continue;
    if (item.type !== oppositeType) continue;
    if (item.category.trim().toLowerCase() !== targetCategory) continue;

    let score = 0;
    const sameLocation =
      Boolean(targetLocation) && item.location.trim().toLowerCase() === targetLocation;
    if (sameLocation) score += 2;

    const itemWords = tokenizeTitle(item.title);
    const sharedWords = targetWords.filter((w) => itemWords.includes(w));
    score += sharedWords.length;

    if (score > 0) {
      results.push({ item, score, sharedWords, sameLocation });
    }
  }

  return results
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime();
    })
    .slice(0, 3);
}

export async function compressImageToJpegBase64(
  file: File,
): Promise<{ base64: string; dataUrl: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Image file is too large (max 20 MB before resizing).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (!naturalW || !naturalH) {
      throw new Error('Invalid image dimensions.');
    }

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to process image in this browser.');
    }

    // Fill white background so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.82;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    let base64 = dataUrl.split(',')[1] || '';

    while (base64.length > MAX_BASE64_LENGTH && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      base64 = dataUrl.split(',')[1] || '';
    }

    if (base64.length > MAX_BASE64_LENGTH) {
      throw new Error('Image is still too large after compression. Try another photo.');
    }

    return { base64, dataUrl };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportAdminCsv(items: AdminItem[]): void {
  const headers = [
    'ID',
    'Type',
    'Status',
    'Flags',
    'Student ID',
    'Title',
    'Category',
    'Location',
    'Date',
    'Description',
    'Holding',
    'Submitted Place',
    'Department',
    'Poster Name',
    'Poster Email',
    'Poster Phone',
    'Likes',
    'Comments Count',
    'Created At',
    'Photo URL',
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.type,
      item.status,
      item.flags,
      item.studentId,
      item.title,
      item.category,
      item.location,
      toDateInputValue(item.date) || item.date,
      item.description,
      item.holding,
      item.place,
      item.department,
      item.name,
      item.email,
      item.phone,
      item.likes,
      item.comments.length,
      item.createdAt,
      item.photo,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  const csvContent = [headers.map(sanitizeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `campus-lost-found-${todayDateValue()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getShareUrl(itemId: string): string {
  return `${window.location.origin}${window.location.pathname}#item-${encodeURIComponent(itemId)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function parseHashRoute(): { kind: 'none' | 'admin' | 'item'; itemId?: string } {
  const hash = window.location.hash || '';
  if (hash === '#admin' || hash.startsWith('#admin/')) {
    return { kind: 'admin' };
  }
  if (hash.startsWith('#item-')) {
    const rawId = hash.slice('#item-'.length).trim();
    if (rawId) {
      try {
        return { kind: 'item', itemId: decodeURIComponent(rawId) };
      } catch {
        return { kind: 'item', itemId: rawId };
      }
    }
  }
  return { kind: 'none' };
}

export function buildMailtoHref(item: Item): string {
  const subject = encodeURIComponent(`Campus Lost & Found: ${item.title}`);
  const body = encodeURIComponent(
    `Hi ${item.name || 'there'},\n\nI saw your ${item.type} post for "${item.title}" (${item.location}).\n\n`,
  );
  return `mailto:${encodeURIComponent(item.email)}?subject=${subject}&body=${body}`;
}
