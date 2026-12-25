"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Loader2, Upload, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMedia, formatDate, dbRemove } from "@/lib/db";
import { useCredentials } from "@/lib/db";
import { uploadMediaFile } from "@/lib/gateway";
import { confirmAction } from "@/components/ui/alert-dialog";
import { slugifyText } from "@/components/admin/resource-manager";

export default function AdminMediaPage() {
  const media = useMedia();
  const creds = useCredentials();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const list = Object.values(media).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const configured = !!(creds.github?.token && creds.github?.owner && creds.github?.repo);

  const uploadFiles = async (files: FileList) => {
    setError("");
    setOk("");
    if (!configured) {
      setError(
        "GitHub credential is not configured. Go to Admin → Credentials, add a token + repository, then come back."
      );
      return;
    }
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        setProgress(`Uploading ${file.name}...`);
        const res = await uploadMediaFile(file, "media");
        if (!res.ok) {
          setError(res.error || `Failed to upload ${file.name}`);
          break;
        }
      }
      setOk("Upload complete! Files are served via jsDelivr CDN.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
      setProgress("");
    }
  };

  const copy = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">Media Library</h1>
        <p className="text-sm text-muted-foreground">
          Upload through the GitHub Contents API — files are committed to your repository and
          served worldwide via jsDelivr.
        </p>
      </div>

      {!configured && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <strong>Setup needed:</strong> add your GitHub token, owner, repository and branch in{" "}
          <a href="/admin/credentials" className="font-semibold underline">
            Credentials
          </a>
          . Then uploads work everywhere (products, services, blog, content editors).
        </div>
      )}

      <div className="rounded-xl border bg-card p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed py-10 text-center transition-colors hover:bg-accent/40">
          {uploading ? (
            <Loader2 className="size-8 animate-spin text-muted-foreground" />
          ) : (
            <Upload className="size-8 text-muted-foreground" />
          )}
          <span className="text-sm font-medium">
            {progress || "Click to select files (images, docs, zips...)"}
          </span>
          <span className="text-xs text-muted-foreground">
            Files land in <code>{creds.github?.basePath || "media"}/</code> on{" "}
            <code>{creds.github?.repo || "your-repo"}</code>
          </span>
          <input
            type="file"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => e.target.files && uploadFiles(e.target.files)}
          />
        </label>
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        {ok && <p className="mt-3 text-sm text-emerald-600">{ok}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((m) => (
          <div key={m.id} className="overflow-hidden rounded-xl border bg-card">
            {/\.(png|jpe?g|gif|webp|svg|ico)$/i.test(m.url) ? (
              <img src={m.url} alt={m.name} className="aspect-video w-full object-cover" loading="lazy" />
            ) : (
              <div className="grid aspect-video w-full place-items-center bg-muted">
                <i className="bi-file-earmark text-3xl text-muted-foreground" />
              </div>
            )}
            <div className="space-y-1.5 p-3">
              <p className="truncate text-xs font-medium">{m.name}</p>
              <p className="text-[10px] text-muted-foreground">{formatDate(m.createdAt)}</p>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-[11px]"
                  onClick={() => copy(m.url)}
                >
                  {copied === m.url ? <i className="bi-check" /> : <Copy className="size-3" />}
                  {copied === m.url ? "Copied" : "Copy URL"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-[11px] text-destructive"
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: `Remove ${m.name}?`,
                      description: "The file stays in the GitHub repository — only the Media Library index entry is deleted.",
                      confirmLabel: "Remove entry",
                      tone: "danger",
                      icon: "bi-images",
                    });
                    if (!ok) return;
                    await dbRemove(`media/${m.id}`);
                  }}
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
            </div>
          </div>
        ))}
        {list.length === 0 && (
          <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
            No media uploaded yet.
          </p>
        )}
      </div>
    </div>
  );
}
