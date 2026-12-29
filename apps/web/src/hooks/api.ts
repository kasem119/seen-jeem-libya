import type { ApiResponse } from "@sjl/shared";
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(String(status));
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "include",
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
    ...(body === undefined
      ? {}
      : body instanceof FormData
        ? { body }
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
  });
  if (!response.ok) throw new ApiError(response.status);
  const result = (await response.json()) as ApiResponse<T>;
  if (!result.ok) throw new ApiError(response.status);
  return result.data;
}
