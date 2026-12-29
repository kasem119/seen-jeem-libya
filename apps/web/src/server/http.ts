import { NextResponse } from "next/server";
import type { ApiResponse } from "@sjl/shared";

export function jsonOk<T>(
  data: T,
  status = 200,
  headers?: HeadersInit,
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    { ok: true, data },
    { status, ...(headers ? { headers } : {}) },
  );
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  details?: Record<string, unknown>,
): NextResponse<ApiResponse<never>> {
  return NextResponse.json(
    {
      ok: false,
      error: details ? { code, message, details } : { code, message },
    },
    { status },
  );
}
