"use client";

/**
 * Track order — public entry. Signed-in customers land in their dashboard
 * orders; visitors are asked to sign in (reference behavior).
 */

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useCopy } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

function TrackInner() {
  const auth = useAuth();
  const copy = useCopy();
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    if (!auth.loading && auth.user) {
      router.replace("/dashboard/orders");
    }
  }, [auth.loading, auth.user, router]);

  const next = params.get("next") || "/dashboard/orders";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-8">
      <p className="eyebrow mb-2">{copy["track_eyebrow"]}</p>
      <h1 className="page-title">
        {copy["track_title"]} <span className="title-accent">{copy["track_titleAccent"]}</span>
      </h1>
      <hr className="hairline my-7" />

      <div className="frame-card p-6">
        <p className="max-w-md text-[14.5px] leading-relaxed text-muted-foreground">
          {copy["track_signinNote"]}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link
            href={`/login?next=${encodeURIComponent(next)}`}
            onClick={() => playSfx("select")}
            className="btn-cta group"
          >
            {copy["track_signinBtn"]}
            <span className="grid size-5 place-items-center rounded-full bg-white/20 transition-transform group-hover:translate-x-0.5">
              <i className="bi-arrow-right text-[11px]" aria-hidden />
            </span>
          </Link>
          <Link
            href={`/register?next=${encodeURIComponent(next)}`}
            onClick={() => playSfx("select")}
            className="btn-frame"
          >
            {copy["track_createBtn"]}
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: "bi-shield-lock", t: copy["track_card1t"], d: copy["track_card1d"] },
          { icon: "bi-patch-check", t: copy["track_card2t"], d: copy["track_card2d"] },
          { icon: "bi-activity", t: copy["track_card3t"], d: copy["track_card3d"] },
        ].map((x) => (
          <div key={x.t} className="frame-card-soft p-4">
            <i className={`${x.icon} text-[18px] text-[var(--signal)]`} aria-hidden />
            <p className="mt-2 text-[13.5px] font-bold">{x.t}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{x.d}</p>
          </div>
        ))}
      </div>
    </main>
  );
}

export default function TrackPage() {
  return (
    <Suspense>
      <TrackInner />
    </Suspense>
  );
}
