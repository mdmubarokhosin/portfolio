"use client";

/**
 * How it works — numbered step cards in the reference bento style.
 */

import Link from "next/link";
import { useGuideSteps, useCopy } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

export default function GuidePage() {
  const steps = useGuideSteps();
  const copy = useCopy();

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-8">
      <p className="eyebrow mb-2">Your order</p>
      <h1 className="page-title">{copy["guide_title"]}</h1>
      {copy["guide_subtitle"] ? (
        <p className="mt-3 max-w-xl text-[14.5px] text-muted-foreground">{copy["guide_subtitle"]}</p>
      ) : null}
      <hr className="hairline my-8" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.id || i} className="frame-card card-glow p-5">
            <span
              className="grid size-9 place-items-center rounded-xl text-[14px] font-extrabold text-white"
              style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
            >
              {i + 1}
            </span>
            <h2 className="font-display mt-3 text-[15.5px] font-bold leading-snug">{s.title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{s.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <Link href="/service" onClick={() => playSfx("select")} className="btn-cta group">
          {copy["checkout_exploreServices"]}
          <span className="grid size-5 place-items-center rounded-full bg-white/20 transition-transform group-hover:translate-x-0.5">
            <i className="bi-arrow-right text-[11px]" aria-hidden />
          </span>
        </Link>
      </div>
    </main>
  );
}
