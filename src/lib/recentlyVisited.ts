export type RecentVisitType = 'subject' | 'chapter' | 'topic' | 'question';

export interface RecentVisitItem {
  path: string;
  title: string;
  subtitle?: string;
  type: RecentVisitType;
  visitedAt: number;
}

const STORAGE_KEY = 'qbank_recent_visits';
const MAX_ITEMS = 6;

export function getRecentVisits(): RecentVisitItem[] {
  if (typeof sessionStorage === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentVisit(item: Omit<RecentVisitItem, 'visitedAt'>): void {
  if (typeof sessionStorage === 'undefined' || !item.path || !item.title) return;
  try {
    const current = getRecentVisits().filter((v) => v.path !== item.path);
    const updated: RecentVisitItem[] = [
      { ...item, visitedAt: Date.now() },
      ...current,
    ].slice(0, MAX_ITEMS);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

export function clearRecentVisits(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
