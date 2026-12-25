"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { seedDefaultsToRTDB } from "@/lib/db";
import { AuthStage, AuthField } from "@/components/auth/auth-stage";
import { playSfx } from "@/lib/sfx";

/**
 * First-admin registration — shown ONLY when the `admins` node in the
 * Realtime Database is empty. The very first registration becomes the
 * DEFAULT (super) admin; afterwards this page refuses new registrations
 * and the normal admin login takes over.
 */
export default function AdminRegisterPage() {
  const { hasAnyAdmin, registerFirstAdmin } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (hasAnyAdmin === true) {
    return (
      <AuthStage eyebrow="Administration" title={<>Admin already<br />exists</>}>
        <div className="frame-card space-y-4 p-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-emerald-500/15 text-2xl text-emerald-400" aria-hidden>
            <i className="bi-shield-check" />
          </span>
          <p className="text-[13.5px] leading-relaxed text-muted-foreground">
            For security, only the FIRST administrator can be created without another admin.
            Please sign in instead.
          </p>
          <Link href="/admin/login" onClick={() => playSfx("select")} className="btn-cta w-full justify-center">
            Go to admin login <i className="bi-arrow-right text-[13px]" aria-hidden />
          </Link>
        </div>
      </AuthStage>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      await registerFirstAdmin(form.name, form.email, form.password);
      // first run: seed the default site content into the database
      try {
        await seedDefaultsToRTDB();
      } catch {}
      playSfx("success");
      router.push("/admin/dashboard");
    } catch (err) {
      const msg = (err as Error).message || "Registration failed";
      setError(
        msg.includes("email-already-in-use")
          ? "An account with this email already exists — try signing in."
          : msg.includes("permission_denied") || msg.includes("PERMISSION_DENIED")
            ? "Database rules denied the write. Review your Firebase Realtime Database rules."
            : msg
      );
      playSfx("error");
      setBusy(false);
    }
  };

  return (
    <AuthStage
      eyebrow="First-time setup"
      title={<>Become the<br />first admin</>}
      footer={
        <>
          Already registered? <Link href="/admin/login" className="font-bold text-foreground underline underline-offset-2">Sign in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <AuthField icon="bi-person" label="Full name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Your name" />
        <AuthField icon="bi-envelope" label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="admin@example.com" />
        <AuthField icon="bi-key" label="Password" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} placeholder="At least 6 characters" />
        <AuthField icon="bi-shield-lock" label="Confirm password" type="password" value={form.confirm} onChange={(v) => setForm({ ...form, confirm: v })} placeholder="Repeat the password" />

        {error && (
          <p className="rounded-xl border border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] p-3 text-[12.5px] text-[var(--signal)]">
            {error}
          </p>
        )}

        <button type="submit" className="btn-cta w-full justify-center" disabled={busy}>
          {busy ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              Creating workspace…
            </>
          ) : (
            <>
              Create admin account <i className="bi-arrow-right text-[13px]" aria-hidden />
            </>
          )}
        </button>
        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          The first registered account becomes the default (super) admin with full control over
          every section of the site.
        </p>
      </form>
    </AuthStage>
  );
}
