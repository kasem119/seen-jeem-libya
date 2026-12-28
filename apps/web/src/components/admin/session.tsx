"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { AdminSessionData, AdminUserSummary } from "@sjl/shared";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/hooks/api";
import { BRAND } from "@/config/brand";
import { labels as l } from "./labels";
const Session = createContext<AdminUserSummary | null>(null);
export function useAdmin() {
  const user = useContext(Session);
  if (!user) throw Error("Missing admin session");
  return user;
}
export function adminRequest<T>(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
) {
  return api<T>("/api/admin/" + path, method, data, signal).catch(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401)
        window.location.replace("/admin/login");
      throw err;
    },
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="office">
      {path === "/admin/login" ? (
        children
      ) : (
        <Guard key={path} path={path}>
          {children}
        </Guard>
      )}
    </div>
  );
}
function Guard({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const [user, set] = useState<AdminUserSummary | null>(null),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    adminRequest<AdminSessionData>(
      "auth/me",
      "GET",
      undefined,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) set(data.user);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, []);
  async function logout() {
    wait(true);
    try {
      await adminRequest("auth/logout", "POST");
      set(null);
      router.replace("/admin/login");
    } catch {
      fail(true);
      wait(false);
    }
  }
  return (
    <>
      {error && (
        <p role="alert">
          {l.error} <button onClick={() => location.reload()}>{l.retry}</button>
        </p>
      )}
      {user ? (
        <Session.Provider value={user}>
          <header>
            <div>
              <strong>{BRAND.nameAr}</strong> · {l.admin}
            </div>
            <div className="tools">
              <bdi dir="ltr">{user.email}</bdi>
              <span className="seal">{l[user.role]}</span>
              <button onClick={logout} disabled={busy}>
                {l.logout}
              </button>
            </div>
          </header>
          <nav>
            {(["questions", "categories", "media"] as const).map((k) => (
              <Link
                key={k}
                href={"/admin/" + k}
                aria-current={path === "/admin/" + k ? "page" : undefined}
              >
                {l[k]}
              </Link>
            ))}
          </nav>
          <main>{children}</main>
        </Session.Provider>
      ) : (
        !error && <p role="status">{l.loading}</p>
      )}
    </>
  );
}
