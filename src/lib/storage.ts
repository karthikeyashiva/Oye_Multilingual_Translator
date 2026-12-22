import type { HistoryItem, FavouriteItem, ConversationSession, AppSettings } from './types';

const KEYS = {
  history: 'oye_history',
  favourites: 'oye_favourites',
  conversations: 'oye_conversations',
  settings: 'oye_settings',
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('Failed to write to storage', e);
  }
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// ---- History ----

export function getHistory(): HistoryItem[] {
  return read<HistoryItem[]>(KEYS.history, []).sort((a, b) => b.timestamp - a.timestamp);
}

export function saveHistoryItem(item: Omit<HistoryItem, 'id' | 'timestamp' | 'favourite'>): HistoryItem {
  const history = getHistory();
  const newItem: HistoryItem = {
    ...item,
    id: generateId(),
    timestamp: Date.now(),
    favourite: false,
  };
  history.unshift(newItem);
  // Keep last 500
  write(KEYS.history, history.slice(0, 500));
  return newItem;
}

export function deleteHistoryItem(id: string): void {
  const history = getHistory().filter((h) => h.id !== id);
  write(KEYS.history, history);
}

export function clearHistory(): void {
  write(KEYS.history, []);
}

export function setHistoryFavourite(id: string, favourite: boolean): void {
  const history = getHistory().map((h) => (h.id === id ? { ...h, favourite } : h));
  write(KEYS.history, history);
}

// ---- Favourites ----

export function getFavourites(): FavouriteItem[] {
  return read<FavouriteItem[]>(KEYS.favourites, []).sort((a, b) => b.timestamp - a.timestamp);
}

export function addFavourite(item: Omit<FavouriteItem, 'id' | 'timestamp'>): FavouriteItem {
  const favourites = getFavourites();
  const existing = favourites.find(
    (f) =>
      f.originalText === item.originalText &&
      f.translatedText === item.translatedText &&
      f.sourceLang === item.sourceLang &&
      f.targetLang === item.targetLang
  );
  if (existing) return existing;

  const newItem: FavouriteItem = {
    ...item,
    id: generateId(),
    timestamp: Date.now(),
  };
  favourites.unshift(newItem);
  write(KEYS.favourites, favourites);
  return newItem;
}

export function removeFavourite(id: string): void {
  const favourites = getFavourites();
  const removed = favourites.find((f) => f.id === id);
  const nextFavourites = favourites.filter((f) => f.id !== id);
  write(KEYS.favourites, nextFavourites);

  if (removed) {
    const history = getHistory().map((item) =>
      item.originalText === removed.originalText &&
      item.translatedText === removed.translatedText &&
      item.targetLang === removed.targetLang
        ? { ...item, favourite: false }
        : item
    );
    write(KEYS.history, history);
  }
}

export function clearFavourites(): void {
  write(KEYS.favourites, []);
  const history = getHistory().map((item) => ({ ...item, favourite: false }));
  write(KEYS.history, history);
}

// ---- Conversations ----

export function getConversations(): ConversationSession[] {
  return read<ConversationSession[]>(KEYS.conversations, []).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
}

export function saveConversation(session: ConversationSession): void {
  const conversations = getConversations();
  const idx = conversations.findIndex((c) => c.id === session.id);
  if (idx >= 0) {
    conversations[idx] = session;
  } else {
    conversations.unshift(session);
  }
  write(KEYS.conversations, conversations);
}

export function deleteConversation(id: string): void {
  const conversations = getConversations().filter((c) => c.id !== id);
  write(KEYS.conversations, conversations);
}

export function clearConversations(): void {
  write(KEYS.conversations, []);
}

// ---- Settings ----

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  defaultSourceLang: 'auto',
  defaultTargetLang: 'te',
  speechRate: 1,
  speechVolume: 1,
  preferredVoice: '',
};

export function getSettings(): AppSettings {
  return read<AppSettings>(KEYS.settings, DEFAULT_SETTINGS);
}

export function saveSettings(settings: AppSettings): void {
  write(KEYS.settings, settings);
}

// ---- Export helpers ----

export function exportToTxt(items: { label: string; content: string }[], filename: string): void {
  const text = items.map((i) => i.content).join('\n\n');
  downloadFile(text, filename, 'text/plain');
}

export function exportToCsv(
  rows: Record<string, string | number>[],
  headers: { key: string; label: string }[],
  filename: string
): void {
  const headerLine = headers.map((h) => `"${h.label}"`).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => `"${String(row[h.key] ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const csv = [headerLine, ...dataLines].join('\n');
  downloadFile(csv, filename, 'text/csv');
}

function downloadFile(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
