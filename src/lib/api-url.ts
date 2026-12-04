export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function apiUrl(path: string): string {
  if (path.startsWith('/api/') || path.startsWith('/catalog-images/')) {
    return `${API_BASE}${path}`;
  }
  return path;
}
