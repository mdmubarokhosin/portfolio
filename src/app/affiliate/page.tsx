"use client";

/**
 * Affiliate — referral partner cards, matching the reference design.
 */

import { useAffiliates } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

export default function AffiliatePage() {
  const affiliates = useAffiliates();

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-8">
      <p className="eyebrow mb-2">Referrals</p>
      <h1 className="page-title">
        Affiliate <span className="title-accent">&amp; partners.</span>
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] text-muted-foreground">
        Explore apps and services through my referral links. They may earn the studio a small
        reward when you use them — at no extra cost to you.
      </p>
      <hr className="hairline my-8" />

      {affiliates.length === 0 ? (
        <div className="frame-card p-12 text-center text-[13.5px] text-muted-foreground">No referral partners listed yet.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {affiliates.map((a) => (
            <a
              key={a.id}
              href={a.href || "#"}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSfx("select")}
              className="frame-card group flex flex-col p-5 transition-transform hover:-translate-y-1"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-[linear-gradient(140deg,var(--cta-top),var(--cta-bottom))] text-xl text-white shadow-md transition-transform group-hover:scale-105">
                <i className={a.icon || "bi-link-45deg"} aria-hidden />
              </span>
              <h2 className="font-display mt-3 text-[15.5px] font-bold">{a.name}</h2>
              <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted-foreground">{a.description}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--signal)]">
                Visit partner <i className="bi-arrow-up-right text-[11px]" aria-hidden />
              </span>
              {a.note ? <span className="mt-1 text-[11px] text-muted-foreground">{a.note}</span> : null}
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
