export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
let refresh: Promise<boolean> | null = null;
export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetch('/api' + path, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  }).catch(() => {
    throw new ApiError(0, 'Unable to connect. Check your internet connection and try again.');
  });
  if (response.status === 401 && retry && (!path.startsWith('/auth/') || path === '/auth/me')) {
    refresh ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then((r) => r.ok)
      .catch(() => {
        throw new ApiError(0, 'Unable to connect. Check your internet connection and try again.');
      })
      .finally(() => {
        refresh = null;
      });
    if (await refresh) return api<T>(path, options, false);
  }
  const body = await response.json().catch(() => ({
    error: {
      message:
        response.status === 429
          ? 'Too many requests. Please wait a moment and try again.'
          : 'XMarket is temporarily unavailable. Please try again shortly.',
    },
  }));
  if (!response.ok) throw new ApiError(response.status, body.error?.message ?? 'Request failed');
  return body.data as T;
}
export const send = <T>(path: string, data: unknown = {}, method = 'POST') =>
  api<T>(path, { method, body: JSON.stringify(data) });
