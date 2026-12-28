"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND } from "@/config/brand";
import { api, ApiError } from "@/hooks/api";
import { labels as l } from "@/components/admin/labels";
import { Crest } from "@/components/game/crest";
export default function Login() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const router = useRouter();
  return (
    <main className="login">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          wait(true);
          fail("");
          try {
            await api("/api/admin/auth/login", "POST", {
              email: String(f.get("email")).trim(),
              password: f.get("password"),
            });
            router.replace("/admin/questions");
          } catch (err) {
            wait(false);
            fail(
              err instanceof ApiError && err.status === 401
                ? l.invalid
                : err instanceof ApiError && err.status === 429
                  ? l.limited
                  : l.error,
            );
          }
        }}
      >
        <Crest />
        <h1>{BRAND.nameAr}</h1>
        <h2>{l.login}</h2>
        <label>
          {l.email}
          <input
            required
            dir="ltr"
            type="email"
            name="email"
            autoComplete="username"
          />
        </label>
        <label>
          {l.password}
          <input
            required
            dir="ltr"
            type="password"
            name="password"
            autoComplete="current-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="gold" disabled={busy}>
          {busy ? l.loading : l.submit}
        </button>
      </form>
    </main>
  );
}
