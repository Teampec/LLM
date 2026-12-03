export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type UnauthorizedHandler = (code: string, message: string) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  if (!response.ok) {
    const code = typeof payload.error === 'string' ? payload.error : 'API_ERROR';
    const message =
      typeof payload.message === 'string'
        ? payload.message
        : `Request failed with status ${response.status}`;

    // Trigger global session-expiration handling when an authenticated request gets 401.
    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler(code, message);
    }

    throw new ApiError(response.status, code, message);
  }

  return payload as T;
}
