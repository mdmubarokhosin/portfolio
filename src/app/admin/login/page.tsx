"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { AuthStage, AuthField } from "@/components/auth/auth-stage";
import { playSfx } from "@/lib/sfx";

/** Admin login — verifies the signed-in account exists inside `admins`. */
export default function AdminLoginPage() {
  const { adminLogin } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await adminLogin(email, password);
      playSfx("success");
      router.push("/admin/dashboard");
    } catch (err) {
      const msg = (err as Error).message || "Login failed";
      setError(
        msg.includes("not an administrator")
          ? "This account is not an administrator."
          : msg.includes("invalid-credential") || msg.includes("wrong-password")
            ? "Invalid email or password."
            : msg
      );
      playSfx("error");
      setBusy(false);
    }
  };

  return (
    <AuthStage
      eyebrow="Administration"
      title={<>Admin<br />sign in</>}
      footer={
        <>
          First time? <Link href="/admin" className="font-bold text-foreground underline underline-offset-2">Register the first admin</Link> · {" "}
          <Link href="/" className="hover:text-foreground">Back to website</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <AuthField icon="bi-shield-lock" label="Admin email" type="email" value={email} onChange={setEmail} placeholder="admin@example.com" />
        <AuthField icon="bi-key" label="Password" type="password" value={password} onChange={setPassword} placeholder="Enter your password" />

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
              Sign in to workspace <i className="bi-arrow-right text-[13px]" aria-hidden />
            </>
          )}
        </button>
      </form>
    </AuthStage>
  );
}
