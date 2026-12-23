import type {
  AdminItem,
  ApiResponse,
  CreateItemPayload,
  Item,
  ItemStatus,
} from '../types';

const RAW_API_URL = String(import.meta.env.VITE_API_URL ?? '').trim();

export const API_URL = RAW_API_URL.replace(/\/+$/, '');
export const isApiConfigured = Boolean(API_URL && /^https?:\/\//i.test(API_URL));

function normalizeStatus(value: unknown): ItemStatus {
  const s = String(value ?? 'open').trim().toLowerCase();
  if (s === 'returned' || s === 'hidden') return s;
  return 'open';
}

function normalizeItem<T extends Item | AdminItem>(raw: Record<string, unknown>, isAdmin: boolean): T {
  const typeVal = String(raw.type ?? 'lost').toLowerCase() === 'found' ? 'found' : 'lost';
  const holdingVal = String(raw.holding ?? '').trim();
  const holding = holdingVal === 'with_me' || holdingVal === 'submitted' ? holdingVal : '';
  const rawComments = Array.isArray(raw.comments) ? raw.comments : [];

  const base: Item = {
    id: String(raw.id ?? ''),
    type: typeVal,
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Other'),
    description: String(raw.description ?? ''),
    location: String(raw.location ?? 'Other'),
    date: String(raw.date ?? ''),
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    phone: String(raw.phone ?? ''),
    holding,
    place: String(raw.place ?? ''),
    department: String(raw.department ?? ''),
    photo: String(raw.photo ?? ''),
    status: normalizeStatus(raw.status),
    createdAt: String(raw.createdAt ?? ''),
    likes: Number(raw.likes) || 0,
    liked: Boolean(raw.liked),
    comments: rawComments.map((c) => {
      const co = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
      const commentBase = {
        id: String(co.id ?? ''),
        name: String(co.name ?? ''),
        text: String(co.text ?? ''),
        createdAt: String(co.createdAt ?? ''),
      };
      if (isAdmin) {
        return {
          ...commentBase,
          studentId: String(co.studentId ?? ''),
        };
      }
      return commentBase;
    }),
  };

  if (isAdmin) {
    return {
      ...base,
      studentId: String(raw.studentId ?? ''),
      flags: Number(raw.flags) || 0,
    } as T;
  }

  return base as T;
}

async function postApi<T>(
  payload: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<ApiResponse<T>> {
  if (!isApiConfigured) {
    return {
      ok: false,
      error: 'API endpoint is not configured. Set VITE_API_URL in your environment.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: 'You appear to be offline. Check your connection and try again.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25_000);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      window.clearTimeout(timeoutId);
      return { ok: false, error: 'Request cancelled.' };
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        // text/plain avoids a CORS preflight request to Google Apps Script
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: ApiResponse<T>;
    try {
      parsed = JSON.parse(text) as ApiResponse<T>;
    } catch {
      return {
        ok: false,
        error: 'Received an unexpected response from the server. Check your VITE_API_URL deployment.',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        error: parsed?.error || `Request failed (${response.status}).`,
      };
    }

    if (!parsed || typeof parsed.ok !== 'boolean') {
      return {
        ok: false,
        error: 'Invalid server response format.',
      };
    }

    return parsed;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (signal?.aborted) {
        return { ok: false, error: 'Request cancelled.' };
      }
      return { ok: false, error: 'The server took too long to respond. Please try again.' };
    }
    return {
      ok: false,
      error: 'Unable to reach the server. Check your internet connection and try again.',
    };
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function loginStudent(studentId: string): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'login', studentId });
}

export async function fetchItems(
  studentId: string,
  signal?: AbortSignal,
): Promise<ApiResponse<Item[]>> {
  const res = await postApi<Record<string, unknown>[]>({ action: 'list', studentId }, signal);
  if (!res.ok) return { ok: false, error: res.error };
  const items = Array.isArray(res.items)
    ? res.items.map((raw) => normalizeItem<Item>(raw, false))
    : [];
  return { ok: true, items };
}

export async function createItem(
  studentId: string,
  data: CreateItemPayload,
): Promise<ApiResponse<never>> {
  return postApi<never>({
    action: 'create',
    studentId,
    code: data.code,
    type: data.type,
    title: data.title,
    category: data.category,
    description: data.description,
    location: data.location,
    date: data.date,
    name: data.name,
    email: data.email,
    phone: data.phone,
    pin: data.pin,
    image: data.image,
    ...(data.type === 'found'
      ? {
          holding: data.holding || 'with_me',
          place: data.holding === 'submitted' ? data.place || '' : '',
          department: data.holding === 'submitted' ? data.department || '' : '',
        }
      : {}),
  });
}

export async function toggleLike(studentId: string, id: string): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'like', studentId, id });
}

export async function addComment(
  studentId: string,
  id: string,
  name: string,
  text: string,
): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'comment', studentId, id, name, text });
}

export async function reportItem(studentId: string, id: string): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'report', studentId, id });
}

export async function resolveItem(
  studentId: string,
  id: string,
  pin: string,
): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'resolve', studentId, id, pin });
}

export async function notifyPoster(
  studentId: string,
  id: string,
  name: string,
  email: string,
  text: string,
): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'notify', studentId, id, name, email, text });
}

export async function adminFetchItems(
  key: string,
  signal?: AbortSignal,
): Promise<ApiResponse<AdminItem[]>> {
  const res = await postApi<Record<string, unknown>[]>({ action: 'adminList', key }, signal);
  if (!res.ok) return { ok: false, error: res.error };
  const items = Array.isArray(res.items)
    ? res.items.map((raw) => normalizeItem<AdminItem>(raw, true))
    : [];
  return { ok: true, items };
}

export async function adminUpdateStatus(
  key: string,
  id: string,
  status: ItemStatus,
): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'adminStatus', key, id, status });
}

export async function adminDeleteItem(key: string, id: string): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'adminDelete', key, id });
}

export async function adminDeleteComment(
  key: string,
  commentId: string,
): Promise<ApiResponse<never>> {
  return postApi<never>({ action: 'adminDeleteComment', key, id: commentId });
}
