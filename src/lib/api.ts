const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

const apiBaseUrl = configuredApiUrl ? configuredApiUrl.replace(/\/$/, "") : "";

/**
 * Builds API URLs without exposing server-only secrets to the browser.
 * Keep this empty in local development to use the local Next API routes.
 */
export function apiUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${apiBaseUrl}${normalizedPath}`;
}

export function apiFetch(input: string, init?: RequestInit) {
  return fetch(apiUrl(input), init);
}
