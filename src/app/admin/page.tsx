"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

/**
 * /admin — routing hub.
 * If the Realtime Database has NO admin yet → first-admin registration page.
 * Otherwise → admin login. Signed-in admins land straight in the workspace.
 */
export default function AdminEntryPage() {
  const { hasAnyAdmin, isAdmin, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (isAdmin) {
      router.replace("/admin/dashboard");
      return;
    }
    if (hasAnyAdmin === false) router.replace("/admin/register");
    else if (hasAnyAdmin === true) router.replace("/admin/login");
  }, [hasAnyAdmin, isAdmin, loading, router]);

  return (
    <div className="auth-stage grid min-h-[80vh] place-items-center">
      <div className="flex flex-col items-center gap-4">
        <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
        <p className="text-[13px] text-muted-foreground">Checking administrator records…</p>
      </div>
    </div>
  );
}
