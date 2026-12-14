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
  const method = (init?.method ?? "GET").toUpperCase();
  const headers = new Headers(init?.headers);
  if (!["GET", "HEAD", "OPTIONS"].includes(method) && typeof document !== "undefined") {
    const csrf = document.cookie
      .split(";")
      .map((part) => part.trim().split("="))
      .find(([name]) => name === "install_csrf")?.[1];
    if (csrf) headers.set("x-csrf-token", decodeURIComponent(csrf));
  }
  return fetch(apiUrl(input), { ...init, headers });
}
