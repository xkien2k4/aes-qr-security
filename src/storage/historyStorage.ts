import type { HistoryRecord } from '../types/crypto';

const STORAGE_KEY = 'aes_qr_security_history_v1';
const MAX_HISTORY_ITEMS = 50;

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Loads sanitized cryptographic operation metadata from LocalStorage.
 * Never reads or stores passwords, derived keys, or plaintext messages.
 */
export function loadHistory(): HistoryRecord[] {
  const storage = getSafeStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HistoryRecord =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.createdAt === 'string' &&
        (item.operation === 'encrypt' || item.operation === 'decrypt') &&
        (item.status === 'success' || item.status === 'error')
    );
  } catch {
    return [];
  }
}

export function addHistoryRecord(
  record: Omit<HistoryRecord, 'id' | 'createdAt'>
): HistoryRecord[] {
  const existing = loadHistory();
  const entry: HistoryRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };

  const updated = [entry, ...existing].slice(0, MAX_HISTORY_ITEMS);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Storage quota exceeded or restricted; keep in-memory state safely
    }
  }
  return updated;
}

export function deleteHistoryRecord(id: string): HistoryRecord[] {
  const updated = loadHistory().filter((item) => item.id !== id);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage write errors
    }
  }
  return updated;
}

export function clearHistory(): HistoryRecord[] {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear errors
    }
  }
  return [];
}
