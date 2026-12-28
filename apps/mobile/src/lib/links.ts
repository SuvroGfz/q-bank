import { QBANK_DEFAULT_WEB_URL } from '@qbank/shared';

export function getWebBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_WEB_URL || QBANK_DEFAULT_WEB_URL;
  return raw.replace(/\/+$/, '');
}

export function buildShareUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getWebBaseUrl()}${normalized}`;
}
