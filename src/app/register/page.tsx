"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useCopy } from "@/lib/db";
import { AuthStage, AuthField, GoogleButton } from "@/components/auth/auth-stage";
import { playSfx } from "@/lib/sfx";

function RegisterInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const auth = useAuth();
  const copy = useCopy();
  const regTitle = (copy["auth_registerTitle"] || "").split("|");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verifySent, setVerifySent] = useState(false);

  const friendly = (msg: string) =>
    msg.includes("email-already-in-use")
      ? "An account already exists with this email — try signing in."
      : msg.includes("weak-password")
        ? "Password must be at least 6 characters."
        : msg.includes("invalid-email")
          ? "That email address looks invalid."
          : msg;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      const user = await auth.registerUser(name, email, password);
      // send the verification email (reference flow: confirm → sign in)
      try {
        const { sendEmailVerification } = await import("firebase/auth");
        const { auth: firebaseAuth } = await import("@/lib/firebase");
        await sendEmailVerification(user, {
          url: `${window.location.origin}/login?verified=1`,
        });
        setVerifySent(true);
      } catch {}
      playSfx("success");
      // small delay so the success state is visible, then continue
      setTimeout(() => router.push(next), verifySent ? 2600 : 400);
    } catch (err) {
      setError(friendly((err as Error).message || "Registration failed"));
      playSfx("error");
      setBusy(false);
    }
  };

  const google = async () => {
    setError("");
    setBusy(true);
    try {
      await auth.loginWithGoogle();
      playSfx("success");
      router.push(next);
    } catch (err) {
      setError(friendly((err as Error).message || "Google sign-in failed"));
      setBusy(false);
    }
  };

  if (verifySent) {
    return (
      <AuthStage eyebrow="Account created" title="Check your email">
        <div className="frame-card space-y-4 p-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-emerald-500/15 text-2xl text-emerald-400" aria-hidden>
            <i className="bi-envelope-check" />
          </span>
          <p className="text-[14px] leading-relaxed text-muted-foreground">
            Open the confirmation link in your email, then sign in to continue. You can keep
            browsing while you confirm — your account already works.
          </p>
          <Link href="/login" onClick={() => playSfx("select")} className="btn-cta w-full justify-center">
            Continue to sign in <i className="bi-arrow-right text-[13px]" aria-hidden />
          </Link>
        </div>
      </AuthStage>
    );
  }

  return (
    <AuthStage
      eyebrow="New account"
      title={regTitle.length > 1 ? <>{regTitle[0]}<br />{regTitle.slice(1).join("|")}</> : <>{regTitle[0]}</>}
      footer={
        <>
          {copy["auth_haveAccount"]}{" "}
          <Link
            href={`/login?next=${encodeURIComponent(next)}`}
            onClick={() => playSfx("select")}
            className="font-bold text-foreground underline underline-offset-2"
          >
            {copy["auth_signInLink"]}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <AuthField icon="bi-person" label="Full name" value={name} onChange={setName} placeholder="Your name" autoComplete="name" />
        <AuthField icon="bi-envelope" label="Email address" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" />
        <AuthField icon="bi-key" label="Password" type="password" value={password} onChange={setPassword} placeholder="At least 6 characters" autoComplete="new-password" />
        <AuthField icon="bi-shield-lock" label="Confirm password" type="password" value={confirm} onChange={setConfirm} placeholder="Repeat the password" autoComplete="new-password" />

        {error && (
          <p className="rounded-xl border border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] p-3 text-[12.5px] text-[var(--signal)]">
            {error}
          </p>
        )}

        <button type="submit" className="btn-cta w-full justify-center" disabled={busy}>
          {busy ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              Creating…
            </>
          ) : (
            <>
              Create account <i className="bi-arrow-right text-[13px]" aria-hidden />
            </>
          )}
        </button>

        <div className="flex items-center gap-3 pt-1 text-[11px] text-muted-foreground">
          <span className="h-px flex-1 bg-[var(--frame-outline)]" aria-hidden />
          or
          <span className="h-px flex-1 bg-[var(--frame-outline)]" aria-hidden />
        </div>

        <GoogleButton onClick={google} disabled={busy} />

        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          By continuing you agree to the{" "}
          <Link href="/contact?tab=terms" className="underline underline-offset-2">Terms &amp; Conditions</Link>,{" "}
          <Link href="/contact?tab=privacy" className="underline underline-offset-2">Privacy Policy</Link> and{" "}
          <Link href="/contact?tab=refund" className="underline underline-offset-2">Refund Policy</Link>.
        </p>
      </form>
    </AuthStage>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterInner />
    </Suspense>
  );
}
