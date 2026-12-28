import { GAME_DEFAULTS } from "@sjl/game-engine";
import { BRAND } from "@/config/brand";
import { getBindingsHealth } from "@/lib/cloudflare/health";
import { ar } from "@/lib/i18n/ar";
import { formatNumber } from "@/lib/i18n/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const health = await getBindingsHealth();

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-full rounded-card border border-gold/25 bg-surface p-8 shadow-2xl sm:p-12">
        <p className="mb-4 text-base text-muted sm:text-lg">
          {ar.home.statusBanner}
        </p>

        <h1 className="mb-3 font-display text-[clamp(2.25rem,5vw,4rem)] font-bold text-gold">
          {BRAND.nameAr}
        </h1>

        <p className="mb-8 text-[clamp(1.125rem,2vw,1.5rem)] text-sand">
          {BRAND.taglineAr}
        </p>

        <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
          <span className="text-sm text-muted">{ar.home.tiersLabel}:</span>
          {GAME_DEFAULTS.tierPoints.map((points) => (
            <span
              key={points}
              className="rounded-cell border border-sand/15 bg-surface-2 px-4 py-1.5 text-lg font-bold text-gold-soft tabular-nums"
            >
              <bdi dir="ltr">{formatNumber(points)}</bdi>
            </span>
          ))}
        </div>

        <section
          aria-labelledby="system-status-heading"
          className="mx-auto max-w-md rounded-cell border border-sand/10 bg-bg/60 p-5 text-start"
        >
          <h2
            id="system-status-heading"
            className="mb-3 text-sm font-bold text-sand"
          >
            {ar.home.systemStatusHeading}
          </h2>
          <ul className="space-y-2 text-base">
            <li
              data-testid="d1-status"
              data-status={health.d1}
              className="flex items-center gap-3"
            >
              <span
                aria-hidden="true"
                className={
                  health.d1 === "ok"
                    ? "inline-block h-2.5 w-2.5 rounded-full bg-success"
                    : "inline-block h-2.5 w-2.5 rounded-full bg-danger"
                }
              />
              <span>{health.d1 === "ok" ? ar.home.dbOk : ar.home.dbError}</span>
            </li>
            <li
              data-testid="r2-status"
              data-status={health.r2}
              className="flex items-center gap-3"
            >
              <span
                aria-hidden="true"
                className={
                  health.r2 === "ok"
                    ? "inline-block h-2.5 w-2.5 rounded-full bg-success"
                    : "inline-block h-2.5 w-2.5 rounded-full bg-danger"
                }
              />
              <span>{health.r2 === "ok" ? ar.home.r2Ok : ar.home.r2Error}</span>
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
