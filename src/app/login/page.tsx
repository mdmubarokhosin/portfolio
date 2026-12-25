"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useCopy } from "@/lib/db";
import { AuthStage, AuthField, GoogleButton } from "@/components/auth/auth-stage";
import { playSfx } from "@/lib/sfx";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const auth = useAuth();
  const copy = useCopy();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loginTitle = (copy["auth_loginTitle"] || "").split("|");

  const friendly = (msg: string) =>
    msg.includes("invalid-credential") || msg.includes("wrong-password")
      ? "Invalid email or password."
      : msg.includes("user-not-found")
        ? "No account found with this email."
        : msg.includes("too-many-requests")
          ? "Too many attempts. Please try again later."
          : msg.includes("email-not-verified")
            ? msg
            : msg;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await auth.loginUser(email, password);
      playSfx("success");
      router.push(next);
    } catch (err) {
      setError(friendly((err as Error).message || "Login failed"));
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

  return (
    <AuthStage
      eyebrow="Account"
      title={loginTitle.length > 1 ? <>{loginTitle[0]}<br />{loginTitle.slice(1).join("|")}</> : <>{loginTitle[0]}</>}
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href={`/register?next=${encodeURIComponent(next)}`}
            onClick={() => playSfx("select")}
            className="font-bold text-foreground underline underline-offset-2"
          >
            {copy["auth_createOne"]}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <AuthField icon="bi-envelope" label="Email address" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" />
        <AuthField icon="bi-key" label="Password" type="password" value={password} onChange={setPassword} placeholder="Enter your password" autoComplete="current-password" />

        {error && (
          <p className="rounded-xl border border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] p-3 text-[12.5px] text-[var(--signal)]">
            {error}
          </p>
        )}

        <button type="submit" className="btn-cta w-full justify-center" disabled={busy}>
          {busy ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              Signing in…
            </>
          ) : (
            <>
              {copy["auth_loginBtn"]} <i className="bi-arrow-right text-[13px]" aria-hidden />
            </>
          )}
        </button>

        <div className="flex items-center justify-between text-[12.5px]">
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground"
            onClick={async () => {
              if (!email) {
                setError("Enter your email first, then click reset.");
                return;
              }
              try {
                await auth.resetPassword(email);
                setError("Password reset email sent — check your inbox.");
              } catch {
                setError("Could not send the reset email.");
              }
            }}
          >
            {copy["auth_forgot"]}
          </button>
          <Link href="/admin" className="text-muted-foreground hover:text-foreground">
            {copy["auth_adminSignIn"]}
          </Link>
        </div>

        <div className="flex items-center gap-3 pt-1 text-[11px] text-muted-foreground">
          <span className="h-px flex-1 bg-[var(--frame-outline)]" aria-hidden />
          or
          <span className="h-px flex-1 bg-[var(--frame-outline)]" aria-hidden />
        </div>

        <GoogleButton onClick={google} disabled={busy} />
      </form>
    </AuthStage>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
