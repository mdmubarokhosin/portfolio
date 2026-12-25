"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, XCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCredentials, dbSet } from "@/lib/db";
import { testGithub, testOnlinePayment } from "@/lib/gateway";
import { confirmAction } from "@/components/ui/alert-dialog";
import type { GithubCredential, OnlinePaymentCredential } from "@/lib/types";

export default function AdminCredentialsPage() {
  const creds = useCredentials();
  const [gh, setGh] = useState<GithubCredential>({
    token: "",
    owner: "",
    repo: "",
    branch: "main",
    basePath: "media",
    customDomain: "",
  });
  const [pp, setPp] = useState<OnlinePaymentCredential>({
    baseUrl: "https://pay.mdmubarok.com",
    apiKey: "",
    webhookSecret: "",
    active: true,
    label: "Online Payment",
  });
  const [savingGh, setSavingGh] = useState(false);
  const [savingPp, setSavingPp] = useState(false);
  const [testingGh, setTestingGh] = useState(false);
  const [testingPp, setTestingPp] = useState(false);
  const [ghResult, setGhResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [ppResult, setPpResult] = useState<{ ok: boolean; message: string } | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors saved credentials into the form (source is memoized in useCredentials)
  useEffect(() => {
    if (creds.github) setGh((g) => ({ ...g, ...creds.github }));
    if (creds.onlinepayment) setPp((p) => ({ ...p, ...creds.onlinepayment }));
  }, [creds.github, creds.onlinepayment]);

  const saveGh = async () => {
    setSavingGh(true);
    setGhResult(null);
    try {
      await dbSet("settings/credentials/github", gh);
      setGhResult({ ok: true, message: "GitHub credential saved." });
    } catch (err) {
      setGhResult({ ok: false, message: (err as Error).message });
    } finally {
      setSavingGh(false);
    }
  };

  const savePp = async () => {
    setSavingPp(true);
    setPpResult(null);
    try {
      await dbSet("settings/credentials/onlinepayment", pp);
      // mirror the PUBLIC, non-secret part (hosted-checkout base URL) so the
      // static site can build the no-bridge form fallback without exposing keys
      await dbSet("settings/payment/public", { baseUrl: pp.baseUrl || "" }).catch(() => {});
      setPpResult({ ok: true, message: "Online Payment credential saved." });
    } catch (err) {
      setPpResult({ ok: false, message: (err as Error).message });
    } finally {
      setSavingPp(false);
    }
  };

  const testGh = async () => {
    setTestingGh(true);
    setGhResult(null);
    try {
      setGhResult(await testGithub());
    } catch (err) {
      setGhResult({ ok: false, message: (err as Error).message });
    } finally {
      setTestingGh(false);
    }
  };

  const testPp = async () => {
    setTestingPp(true);
    setPpResult(null);
    try {
      setPpResult(await testOnlinePayment());
    } catch (err) {
      setPpResult({ ok: false, message: (err as Error).message });
    } finally {
      setTestingPp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">Credentials</h1>
        <p className="text-sm text-muted-foreground">
          Add, edit, delete and live-test the API credentials that power the site. Everything
          is stored in Firebase Realtime Database.
        </p>
      </div>

      {/* ── ONLINE PAYMENT ── */}
      <section className="rounded-xl border bg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <i className="bi-credit-card" />
              Online Payment (payment gateway)
            </h2>
            <p className="text-xs text-muted-foreground">
              Powers checkout, verification and webhooks. Shown everywhere as
              &ldquo;Online Payment&rdquo;.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Active</span>
            <Switch checked={pp.active} onCheckedChange={(v) => setPp({ ...pp, active: v })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="pp-base">Gateway Base URL</Label>
            <Input
              id="pp-base"
              value={pp.baseUrl}
              onChange={(e) => setPp({ ...pp, baseUrl: e.target.value })}
              placeholder="https://pay.mdmubarok.com"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="pp-key">API Key</Label>
            <Input
              id="pp-key"
              type="password"
              value={pp.apiKey}
              onChange={(e) => setPp({ ...pp, apiKey: e.target.value })}
              placeholder="Your gateway API key (Create + Verify permissions)"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="pp-secret">Webhook Signing Secret</Label>
            <Input
              id="pp-secret"
              type="password"
              value={pp.webhookSecret}
              onChange={(e) => setPp({ ...pp, webhookSecret: e.target.value })}
              placeholder="Admin → Brand Settings → API Settings"
            />
            <p className="text-xs text-muted-foreground">
              Used to verify the X-PP-Signature HMAC header on incoming webhooks.
            </p>
            <p className="text-xs text-muted-foreground">
              Webhook endpoint: <code className="rounded bg-muted px-1">https://YOURDOMAIN/ppbridge.php?action=webhook</code>
            </p>
            <p className="text-xs text-muted-foreground">
              Endpoints used (server-side via ppbridge.php, key sent as <code className="rounded bg-muted px-1">Authorization: Bearer</code> and{" "}
              <code className="rounded bg-muted px-1">mh-profess0rpay-api-key</code>): <code className="rounded bg-muted px-1">POST /api/create-payment</code>,{" "}
              <code className="rounded bg-muted px-1">POST /api/verify-payment</code> — with{" "}
              <code className="rounded bg-muted px-1">/api/checkout/redirect</code> as automatic fallback.
            </p>
            <p className="text-xs text-muted-foreground">
              Tip: if these fields are empty but the gateway is already configured in a
              previous record of your database, the site keeps using that credential — the
              Test button below tells you whether it works.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={savePp} disabled={savingPp} className="gap-2">
            {savingPp && <Loader2 className="size-4 animate-spin" />}
            Save Credential
          </Button>
          <Button variant="outline" onClick={testPp} disabled={testingPp} className="gap-2">
            {testingPp ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            Test — does it work?
          </Button>
          <Button
            variant="outline"
            className="gap-2 text-destructive hover:text-destructive"
            onClick={async () => {
              const ok = await confirmAction({
                title: "Delete the Online Payment credential?",
                description: "Checkout, verification and webhooks stop working until a new gateway credential is saved.",
                confirmLabel: "Delete",
                tone: "danger",
                icon: "bi-credit-card",
              });
              if (!ok) return;
              await dbSet("settings/credentials/onlinepayment", null);
              setPp({ baseUrl: "https://pay.mdmubarok.com", apiKey: "", webhookSecret: "", active: true, label: "Online Payment" });
              setPpResult(null);
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        </div>
        {ppResult && (
          <p className={`mt-3 flex items-center gap-2 text-sm ${ppResult.ok ? "text-emerald-600" : "text-destructive"}`}>
            {ppResult.ok ? <ShieldCheck className="size-4" /> : <XCircle className="size-4" />}
            {ppResult.message}
          </p>
        )}
      </section>

      {/* ── GITHUB MEDIA ── */}
      <section className="rounded-xl border bg-card p-6">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <i className="bi-github" />
            GitHub Media Repository
          </h2>
          <p className="text-xs text-muted-foreground">
            Files upload via the GitHub Contents API and are served through jsDelivr.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="gh-token">Personal Access Token (contents: write)</Label>
            <Input
              id="gh-token"
              type="password"
              value={gh.token}
              onChange={(e) => setGh({ ...gh, token: e.target.value })}
              placeholder="ghp_..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gh-owner">Owner / Username</Label>
            <Input
              id="gh-owner"
              value={gh.owner}
              onChange={(e) => setGh({ ...gh, owner: e.target.value })}
              placeholder="mdmubarokhosin"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gh-repo">Repository</Label>
            <Input
              id="gh-repo"
              value={gh.repo}
              onChange={(e) => setGh({ ...gh, repo: e.target.value })}
              placeholder="Resources (or a dedicated media repo)"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gh-branch">Branch</Label>
            <Input
              id="gh-branch"
              value={gh.branch}
              onChange={(e) => setGh({ ...gh, branch: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gh-path">Base Folder</Label>
            <Input
              id="gh-path"
              value={gh.basePath}
              onChange={(e) => setGh({ ...gh, basePath: e.target.value })}
              placeholder="media"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="gh-domain">Custom CDN Domain (optional)</Label>
            <Input
              id="gh-domain"
              value={gh.customDomain || ""}
              onChange={(e) => setGh({ ...gh, customDomain: e.target.value })}
              placeholder="https://cdn.yourdomain.com (leave empty for jsDelivr)"
            />
            <p className="text-xs text-muted-foreground">
              Files will be served from:{" "}
              <code className="rounded bg-muted px-1">
                {gh.customDomain
                  ? `${gh.customDomain || ""}/${gh.basePath || "media"}/...`
                  : `https://cdn.jsdelivr.net/gh/${gh.owner || "owner"}/${gh.repo || "repo"}@${gh.branch || "main"}/${gh.basePath || "media"}/...`}
              </code>
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={saveGh} disabled={savingGh} className="gap-2">
            {savingGh && <Loader2 className="size-4 animate-spin" />}
            Save Credential
          </Button>
          <Button variant="outline" onClick={testGh} disabled={testingGh} className="gap-2">
            {testingGh ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            Test — does it work?
          </Button>
          <Button
            variant="outline"
            className="gap-2 text-destructive hover:text-destructive"
            onClick={async () => {
              const ok = await confirmAction({
                title: "Delete the GitHub credential?",
                description: "Media uploads to the GitHub repository and the Media Library stop working until a new credential is saved.",
                confirmLabel: "Delete",
                tone: "danger",
                icon: "bi-github",
              });
              if (!ok) return;
              await dbSet("settings/credentials/github", null);
              setGh({ token: "", owner: "", repo: "", branch: "main", basePath: "media", customDomain: "" });
              setGhResult(null);
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        </div>
        {ghResult && (
          <p className={`mt-3 flex items-center gap-2 text-sm ${ghResult.ok ? "text-emerald-600" : "text-destructive"}`}>
            {ghResult.ok ? <ShieldCheck className="size-4" /> : <XCircle className="size-4" />}
            {ghResult.message}
          </p>
        )}
      </section>
    </div>
  );
}
