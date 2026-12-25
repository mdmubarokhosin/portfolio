"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Contact & support hub — reference style: hero card, pill tab navigation
 * (About / Contact / legal docs), info tiles and the message form.
 * Tabs also accept ?tab=<docId> deep links (footer legal links).
 */

import { Suspense, useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useSiteData, useLegalDocs, useContactHub } from "@/lib/db";
import { ContactForm } from "@/components/contact-form";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export default function ContactPage() {
  return (
    <Suspense>
      <ContactInner />
    </Suspense>
  );
}

function ContactInner() {
  const site = useSiteData();
  const legal = useLegalDocs();
  const hub = useContactHub();
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") || "contact");

  useEffect(() => {
    const t = params.get("tab");
    if (t) setTab(t);
  }, [params]);

  const activeDoc = useMemo(() => legal.find((l) => l.id === tab), [legal, tab]);
  const email = site.identity.email || hub.emailButton || "support@mdmubarok.com";

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-8">
      {/* hero card */}
      <div className="offer-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <p className="eyebrow !text-white/70">{hub.eyebrow || "Contact & Support"}</p>
        <h1 className="font-display mt-1.5 text-[clamp(1.6rem,1.2rem+1.8vw,2.2rem)] font-bold">{hub.title || "Contact"}</h1>
        <p className="mt-1.5 text-[13.5px] text-white/75">{hub.subtitle}</p>
      </div>

      {/* tabs */}
      <div className="mt-6 flex flex-wrap gap-1.5">
        {legal.map((l) => (
          <button
            key={l.id}
            type="button"
            className="pill-tab"
            data-active={tab === l.id}
            onClick={() => { playSfx("swipe"); setTab(l.id); }}
          >
            {l.label}
          </button>
        ))}
      </div>

      {/* panel */}
      {tab === "contact" ? (
        <div className="mt-6 space-y-4">
          <div className="frame-card p-5 sm:p-6">
            <h2 className="font-display mb-1 text-[16.5px] font-bold">Business &amp; support details</h2>
            <p className="mb-4 text-[13px] leading-relaxed text-muted-foreground">
              For pre-order questions, existing order tracking, payment verification, or refund
              requests, reach out using the official channels below. Please include your{" "}
              <strong className="text-foreground">Order ID</strong> or registered email address for
              faster resolution.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(hub.infoTiles || []).map((t) => (
                <div key={t.id} className="rounded-2xl border border-[var(--frame-outline)] bg-[var(--background)] p-4">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--signal)]">{t.label}</p>
                  <p className="mt-1 text-[14px] font-semibold">{t.value}</p>
                  {t.note ? <p className="mt-0.5 text-[11.5px] text-muted-foreground">{t.note}</p> : null}
                </div>
              ))}
            </div>
            <h3 className="font-display mb-2 mt-6 text-[15px] font-bold">Direct channels</h3>
            <div className="flex flex-wrap gap-2.5">
              <a href={`mailto:${email}`} onClick={() => playSfx("select")} className="btn-cta small">
                <i className="bi-envelope" aria-hidden /> Email {email}
              </a>
              {site.socials
                .filter((s) => s.enabled !== false && /whatsapp|telegram|messenger/i.test(s.name + s.url))
                .slice(0, 2)
                .map((s) => (
                  <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" onClick={() => playSfx("select")} className="btn-frame small">
                    <i className={s.icon?.startsWith("bi-") ? s.icon : "bi-chat-dots"} aria-hidden /> {s.name}
                  </a>
                ))}
            </div>
          </div>

          <div className="frame-card p-5 sm:p-6">
            <h2 className="font-display mb-4 text-[16.5px] font-bold">Send a message</h2>
            <ContactForm />
          </div>
        </div>
      ) : activeDoc ? (
        <div className="frame-card mt-6 p-5 sm:p-7">
          <h2 className="font-display mb-3 text-[18px] font-bold">{activeDoc.title}</h2>
          <div className="prose max-w-none text-[14px] leading-relaxed">
            <Markdown remarkPlugins={[remarkGfm]}>{activeDoc.body}</Markdown>
          </div>
        </div>
      ) : tab === "about" ? (
        <div className="frame-card mt-6 p-5 sm:p-7">
          <h2 className="font-display mb-3 text-[18px] font-bold">{site.about.title}</h2>
          <div className="prose max-w-none text-[14px] leading-relaxed">
            <Markdown remarkPlugins={[remarkGfm]}>{site.about.story}</Markdown>
          </div>
        </div>
      ) : null}
    </main>
  );
}
