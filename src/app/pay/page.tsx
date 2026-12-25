"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Pay — public payment details page: manual channels with QRs + copy
 * buttons and the Online Payment explanation.
 */

import { useState } from "react";
import Link from "next/link";
import { usePaymentSettings, usePayMe, useStoreSettings, useCopy } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

export default function PayPage() {
  const pay = usePaymentSettings();
  const payme = usePayMe();
  const store = useStoreSettings();
  const copy = useCopy();
  const [copied, setCopied] = useState("");

  const channels = (pay.manual.channels || []).filter((c) => c.enabled !== false);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      playSfx("success");
      setTimeout(() => setCopied(""), 2000);
    } catch {}
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-8">
      <p className="eyebrow mb-2">{copy["pay_eyebrow"]}</p>
      <h1 className="page-title">
        {copy["pay_title"]} <span className="title-accent">{copy["pay_titleAccent"]}</span>
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] text-muted-foreground">
        {copy["pay_subtitle"]}
      </p>
      <hr className="hairline my-8" />

      <div className="grid gap-4 md:grid-cols-2">
        {/* online */}
        <div className="frame-card card-glow p-5">
          <span className="grid size-11 place-items-center rounded-2xl bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-lg text-white">
            <i className="bi-credit-card-2-front" aria-hidden />
          </span>
          <h2 className="font-display mt-3 text-[16.5px] font-bold">{copy["pay_onlineTitle"]}</h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
            {pay.onlineNote || "Pay securely with the hosted checkout. Verification is automatic."}
          </p>
          <ul className="mt-3 space-y-2 text-[13px] text-muted-foreground">
            <li className="flex items-center gap-2"><i className="bi-shield-check text-[var(--signal)]" aria-hidden /> Encrypted hosted checkout</li>
            <li className="flex items-center gap-2"><i className="bi-lightning-charge text-[var(--signal)]" aria-hidden /> Orders start automatically after payment</li>
            <li className="flex items-center gap-2"><i className="bi-receipt text-[var(--signal)]" aria-hidden /> Receipt saved to your order</li>
          </ul>
          <Link href="/product" onClick={() => playSfx("select")} className="btn-cta small mt-4 w-fit">
            Shop products <i className="bi-arrow-right text-[12px]" aria-hidden />
          </Link>
        </div>

        {/* manual */}
        <div className="frame-card p-5">
          <span className="grid size-11 place-items-center rounded-2xl border border-[var(--frame-outline)] bg-accent/60 text-lg">
            <i className="bi-phone" aria-hidden />
          </span>
          <h2 className="font-display mt-3 text-[16.5px] font-bold">{copy["pay_manualTitle"]}</h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
            {pay.manual.instructions || "Send the total amount to any channel, then submit the transaction ID on checkout."}
          </p>
          <div className="mt-4 space-y-2.5">
            {channels.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--frame-outline)] p-3.5">
                {c.qr ? (
                  <img src={c.qr} alt={`${c.name} QR`} className="h-16 rounded-lg bg-white object-contain p-1" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold">{c.name}</p>
                  <p className="font-mono text-[12.5px] text-muted-foreground">{c.number}</p>
                  {c.instructions ? <p className="text-[11px] text-muted-foreground">{c.instructions}</p> : null}
                </div>
                <button
                  type="button"
                  className="btn-frame small"
                  onClick={() => copyText(c.number, c.name)}
                >
                  <i className={copied === c.name ? "bi-check2" : "bi-clipboard"} aria-hidden />
                  {copied === c.name ? "Copied" : "Copy"}
                </button>
              </div>
            ))}
          </div>
          <Link href="/contact?tab=contact" onClick={() => playSfx("select")} className="btn-frame small mt-4 w-fit">
            <i className="bi-life-preserver" aria-hidden /> Payment support
          </Link>
        </div>
      </div>

      {/* QR showcase */}
      {payme.enabled && payme.qr ? (
        <div className="frame-card mt-4 flex flex-wrap items-center gap-6 p-6">
          <div className="pay-qr size-40">
            <img src={payme.qr} alt="Payment QR" className="size-full object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[16.5px] font-bold">{payme.title || "Scan & pay"}</h2>
            <p className="mt-1.5 max-w-md text-[13.5px] text-muted-foreground">{payme.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(payme.methodsLabel || []).map((m) => (
                <span key={m} className="pill-tab !py-1 !text-[12px]" data-active>{m}</span>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <p className="mt-6 text-center text-[12px] text-muted-foreground">
        All payments are in {store.currency || "BDT"}. Always include your order number as the
        payment reference.
      </p>
    </main>
  );
}
