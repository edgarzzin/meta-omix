const DEFAULT_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1"
    : (process.env.INTERNAL_API_URL ?? "http://localhost:8000") + "/api/v1";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

async function request<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  opts: RequestOptions = {}
): Promise<T> {
  const url = `${DEFAULT_BASE_URL}${path}`;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(opts.headers ?? {}),
  };
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: opts.signal,
    credentials: "same-origin",
    cache: "no-store",
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  if (!response.ok) {
    let payload: unknown = null;
    if (isJson) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }
    const errBody =
      typeof payload === "object" && payload !== null && "error" in payload
        ? (payload as { error: { code?: string; message?: string; details?: Record<string, unknown> } }).error
        : undefined;
    throw new ApiError(
      response.status,
      errBody?.code ?? "http_error",
      errBody?.message ?? response.statusText,
      errBody?.details
    );
  }
  if (response.status === 204) return undefined as T;
  return (isJson ? await response.json() : await response.text()) as T;
}

export const apiClient = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>("GET", path, undefined, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>("POST", path, body, opts),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>("PATCH", path, body, opts),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>("PUT", path, body, opts),
  delete: <T>(path: string, opts?: RequestOptions) =>
    request<T>("DELETE", path, undefined, opts),
};
