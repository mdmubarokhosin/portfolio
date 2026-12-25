"use client";

/**
 * Profile & security — edit name, phone, address, photo; change password.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { dbUpdate, formatDate, dbGet, dbPush, pushOrderEvent } from "@/lib/db";
import { playSfx } from "@/lib/sfx";
import {
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";

export default function ProfilePage() {
  const auth = useAuth();
  const [form, setForm] = useState({ name: "", phone: "", address: "", city: "", country: "" });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [pwd, setPwd] = useState({ current: "", next: "" });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (auth.profile) {
      setForm({
        name: auth.profile.name || "",
        phone: auth.profile.phone || "",
        address: auth.profile.address || "",
        city: auth.profile.city || "",
        country: auth.profile.country || "",
      });
    }
  }, [auth.profile]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("profile");
    setMsg(null);
    try {
      const patch: Record<string, string> = { name: form.name, phone: form.phone, address: form.address, city: form.city, country: form.country };
      if (photoFile) {
        const { uploadMediaFile } = await import("@/lib/gateway");
        const res = await uploadMediaFile(photoFile, "avatars");
        if (res.ok && res.url) patch.photoURL = res.url;
      }
      await auth.saveProfile(patch);
      setMsg({ ok: true, text: "Profile saved." });
      playSfx("success");
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
      playSfx("error");
    } finally {
      setBusy("");
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("pwd");
    setMsg(null);
    try {
      const u = auth.user;
      if (!u?.email) throw new Error("Not signed in.");
      const cred = EmailAuthProvider.credential(u.email, pwd.current);
      await reauthenticateWithCredential(u, cred);
      await updatePassword(u, pwd.next);
      setPwd({ current: "", next: "" });
      setMsg({ ok: true, text: "Password updated." });
      playSfx("success");
    } catch (err) {
      const m = (err as Error).message || "";
      setMsg({
        ok: false,
        text: m.includes("invalid-credential")
          ? "Current password is incorrect."
          : m.includes("weak-password")
            ? "New password must be at least 6 characters."
            : m.includes("requires-recent-login")
              ? "Please sign out and sign in again, then retry."
              : m,
      });
      playSfx("error");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-4">
      {msg && (
        <p className={`rounded-xl border p-3 text-[13px] ${msg.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] text-[var(--signal)]"}`}>
          {msg.text}
        </p>
      )}

      <form onSubmit={save} className="frame-card p-5">
        <h2 className="font-display mb-4 text-[16.5px] font-bold">Profile</h2>
        <div className="mb-4 flex items-center gap-4">
          {auth.profile?.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={auth.profile.photoURL} alt="" className="size-14 rounded-2xl border border-[var(--frame-outline)] object-cover" />
          ) : (
            <span className="grid size-14 place-items-center rounded-2xl border border-[var(--frame-outline)] bg-accent/60 text-xl">
              <i className="bi-person" aria-hidden />
            </span>
          )}
          <div>
            <label className="btn-frame small cursor-pointer">
              <i className="bi-image" aria-hidden /> Change photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
            </label>
            {photoFile ? <span className="ms-2 text-[12px] text-muted-foreground">{photoFile.name}</span> : null}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Full name</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-person" aria-hidden /></span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Phone</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-telephone" aria-hidden /></span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" /></div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Address</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-geo-alt" aria-hidden /></span><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">City</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-buildings" aria-hidden /></span><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Country</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-globe" aria-hidden /></span><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
          </div>
        </div>
        <button type="submit" className="btn-cta mt-4 justify-center" disabled={busy === "profile"}>
          {busy === "profile" ? "Saving…" : "Save profile"}
        </button>
      </form>

      <form onSubmit={changePassword} className="frame-card p-5">
        <h2 className="font-display mb-1 text-[16.5px] font-bold">Password</h2>
        <p className="mb-4 text-[12.5px] text-muted-foreground">Signed in as {auth.user?.email} · member since {formatDate(auth.profile?.createdAt)}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Current password</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-key" aria-hidden /></span><input type="password" value={pwd.current} onChange={(e) => setPwd({ ...pwd, current: e.target.value })} required /></div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">New password</label>
            <div className="field-icon"><span className="fi-glyph"><i className="bi-shield-lock" aria-hidden /></span><input type="password" value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} minLength={6} required /></div>
          </div>
        </div>
        <button type="submit" className="btn-frame mt-4 justify-center" disabled={busy === "pwd"}>
          {busy === "pwd" ? "Updating…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
