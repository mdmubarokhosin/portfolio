"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Campaign — merch giveaway reveal with the playful drag-out bag
 * interaction, plus services to book with the campaign.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { useServices, useCampaignBanner, dbPush, formatMoney } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

const MERCH = [
  { name: "Tote bag", emoji: "👜", angle: -9, position: 19 },
  { name: "Hoodie", emoji: "🧥", angle: 0, position: 50 },
  { name: "T-shirt", emoji: "👕", angle: 9, position: 81 },
];

export default function CampaignPage() {
  const campaign = useCampaignBanner();
  const services = useServices().services;
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const [notified, setNotified] = useState(false);

  // progressive reveal when the bag opens
  useEffect(() => {
    if (!open) {
      setRevealed(0);
      return;
    }
    if (revealed >= MERCH.length) return;
    const t = setTimeout(() => {
      setRevealed((r) => r + 1);
      playSfx(revealed + 1 >= MERCH.length ? "success" : "select");
    }, 850);
    return () => clearTimeout(t);
  }, [open, revealed]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      playSfx("swipe");
      return;
    }
    setOpen(true);
    playSfx("select");
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-8">
      <p className="eyebrow mb-2">Mubarok campaign</p>
      <h1 className="page-title">
        Merch <span className="title-accent">giveaway.</span>
      </h1>
      <p className="mt-3 max-w-lg text-[14.5px] text-muted-foreground">
        A community giveaway for customers — tap the bag to reveal the merch. Book any service to
        join the next drop.
      </p>

      {/* stage */}
      <div className="campaign-card mt-8 overflow-hidden p-6 sm:p-10">
        <div className="relative mx-auto flex h-72 w-full max-w-xl items-end justify-center">
          {/* fire glow */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="absolute bottom-0 block rounded-full"
                style={{
                  width: 120 + i * 30,
                  height: 40 + i * 22,
                  left: -(60 + i * 15),
                  background: `radial-gradient(closest-side, rgb(244 197 110 / ${0.14 - i * 0.02}), transparent)`,
                }}
              />
            ))}
          </div>

          <AnimatePresence>
            {open &&
              MERCH.map((m, i) =>
                revealed > i ? (
                  <motion.div
                    key={m.name}
                    initial={{ left: "50%", top: "80%", scale: 0.3, opacity: 0, rotate: 0 }}
                    animate={{ left: `${m.position}%`, top: "12%", scale: 1, opacity: 1, rotate: m.angle }}
                    transition={{ type: "spring", stiffness: 245, damping: 24 }}
                    className="absolute flex flex-col items-center gap-1.5"
                    drag
                    dragSnapToOrigin
                    dragElastic={0.5}
                    dragMomentum={false}
                  >
                    <span className="grid size-20 place-items-center rounded-3xl border border-[rgb(244_197_110/0.4)] bg-[rgb(255_255_255/0.08)] text-4xl shadow-xl backdrop-blur-sm">
                      {m.emoji}
                    </span>
                    <span className="text-[12px] font-bold text-[#f7ecd4]">{m.name}</span>
                  </motion.div>
                ) : null
              )}
          </AnimatePresence>

          {/* pocket / bag */}
          <motion.button
            type="button"
            onClick={toggle}
            animate={{ scale: open ? 0.72 : 1, rotate: open ? -4 : 0 }}
            whileTap={{ scale: 0.94 }}
            className="relative z-10 mb-4 grid size-28 place-items-center rounded-[28px] border border-[rgb(244_197_110/0.5)] bg-[linear-gradient(160deg,rgb(255_255_255/0.12),rgb(255_255_255/0.04))] text-5xl shadow-2xl backdrop-blur-sm"
            aria-label={open ? "Close the merch bag" : "Tap bag to reveal merch"}
          >
            {open ? "🎒" : "🛍️"}
          </motion.button>
        </div>

        <div className="mx-auto mt-2 max-w-xl">
          <div className="progress-track" style={{ borderColor: "rgb(244 197 110 / 0.35)" }}>
            <div className="progress-fill" style={{ width: `${Math.round((revealed / MERCH.length) * 100)}%`, background: "linear-gradient(90deg, #ffe9b8, #f4c56e)" }} />
          </div>
          <p className="mt-2 text-center text-[12.5px] text-[rgb(247_236_212/0.8)]">
            {open
              ? revealed >= MERCH.length
                ? "Tap the bag again to close."
                : "Revealing…"
              : "Tap the bag to reveal the merch."}
          </p>
          <div className="mt-3 flex justify-center gap-2.5">
            <button type="button" onClick={toggle} className="btn-white small">
              {open ? "Close bag" : "Open the merch bag"}
            </button>
            <button
              type="button"
              className="btn-frame small !border-[rgb(244_197_110/0.4)] !bg-[rgb(255_255_255/0.08)] !text-[#f7ecd4]"
              onClick={async () => {
                setNotified(true);
                playSfx("success");
                try {
                  await dbPush("campaign-notifications", { at: Date.now(), source: "campaign-page" });
                } catch {}
              }}
            >
              <i className={notified ? "bi-bell-fill" : "bi-bell"} aria-hidden />
              {notified ? "You'll be notified" : "Notify me"}
            </button>
          </div>
        </div>
      </div>

      {/* choose a service */}
      <section className="mt-12" id="campaign-services">
        <h2 className="font-display text-xl font-bold">Choose your service</h2>
        <p className="mt-1 text-[13.5px] text-muted-foreground">Review the service details and continue with your booking.</p>
        <ul className="mt-5 grid gap-2.5 md:grid-cols-2">
          {services.map((s) => (
            <li key={s.id}>
              <Link
                href={`/book/?slug=${s.slug}`}
                onClick={() => playSfx("select")}
                className="frame-card flex items-center gap-3.5 p-4 transition-transform hover:-translate-y-0.5"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-[16px] text-white">
                  <i className={s.image?.startsWith("bi-") ? s.image : "bi-briefcase"} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[14px]">{s.title}</strong>
                  <small className="text-[12px] text-muted-foreground">
                    {formatMoney(s.salePrice || s.price, "৳")}
                    {s.id === "publishing" ? " per app" : ""}
                  </small>
                </span>
                <i className="bi-arrow-right text-[14px] text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* campaign banner echo */}
      {campaign.enabled ? (
        <div className="offer-card mt-10 rounded-3xl p-6 text-center sm:p-8">
          <div className="text-3xl" aria-hidden>{campaign.emoji}</div>
          <h3 className="font-display mt-2 text-xl font-bold">{campaign.title}</h3>
          <p className="mt-1.5 text-[13.5px] text-white/80">{campaign.subtitle}</p>
        </div>
      ) : null}
    </main>
  );
}
