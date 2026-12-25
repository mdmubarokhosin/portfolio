"use client";

/**
 * Shared auth stage — glossy 3D app icon in a spotlight with the ellipse
 * ring, eyebrow + heading and the form card. Used by /login and /register.
 */

import Link from "next/link";
import { useSiteData } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

export function AuthStage({
  eyebrow,
  title,
  children,
  footer,
}: {
  eyebrow: string;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const site = useSiteData();
  return (
    <main className="auth-stage relative min-h-[calc(100dvh-64px)] px-4 pb-16 pt-10 sm:pt-16">
      <div className="relative mx-auto max-w-md">
        {/* app icon + ring */}
        <div className="relative mx-auto mb-2 w-fit">
          <div className="auth-appicon" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={site.identity.avatarUrl || "/me.png"}
              alt=""
              className="size-24 rounded-[26px] object-cover shadow-[inset_0_1px_rgb(255_255_255/0.2),0_8px_24px_rgb(0_0_0/0.55)]"
            />
          </div>
          <div className="auth-ring" style={{ top: "58%" }} aria-hidden />
        </div>

        <div className="relative text-center">
          <p className="eyebrow !text-[10.5px] !text-[var(--signal)]">{eyebrow}</p>
          <h1 className="font-display mt-2 text-[clamp(1.9rem,1.4rem+1.6vw,2.4rem)] font-bold leading-[1.05]">
            {title}
          </h1>
        </div>

        <div className="relative mt-8">{children}</div>

        {footer ? <div className="relative mt-6 text-center text-[13px] text-muted-foreground">{footer}</div> : null}

        <p className="relative mt-10 text-center text-[11px] text-muted-foreground">
          <Link href="/" onClick={() => playSfx("select")} className="hover:text-foreground">
            <i className="bi-arrow-left-short" aria-hidden /> Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}

/** Field with the inline glyph used across auth forms. */
export function AuthField({
  icon,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  required = true,
  autoComplete,
}: {
  icon: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[12.5px] font-semibold text-muted-foreground">{label}</label>
      <div className="field-icon">
        <span className="fi-glyph"><i className={icon} aria-hidden /></span>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
        />
      </div>
    </div>
  );
}

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="btn-frame w-full justify-center"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 11.99 11.99 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
      </svg>
      Continue with Google
    </button>
  );
}
