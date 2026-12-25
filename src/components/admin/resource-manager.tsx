"use client";

/* Generic CRUD manager — powers Products, Services, Coupons, Blog, Skills, etc. */
import { useMemo, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { dbSet, dbRemove, dbPush } from "@/lib/db";
import { uploadMediaFile } from "@/lib/gateway";
import { confirmAction } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export interface FieldDef {
  key: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "number"
    | "switch"
    | "select"
    | "tags" // comma separated
    | "lines" // line separated array
    | "image"
    | "date";
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  required?: boolean;
  hideInTable?: boolean;
  default?: unknown;
  span?: 1 | 2;
}

export interface Resource {
  id: string;
  order?: number;
  [key: string]: unknown;
}

interface ResourceLike {
  id: string;
  [key: string]: unknown;
}

export function ResourceManager({
  title,
  description,
  basePath,
  items,
  fields,
  defaultItem,
  displayField = "title",
  secondaryField,
  thumbField,
  searchPlaceholder = "Search...",
  onChange,
}: {
  title: string;
  description?: string;
  basePath: string;
  items: unknown[];
  fields: FieldDef[];
  defaultItem: Record<string, unknown>;
  displayField?: string;
  secondaryField?: string;
  thumbField?: string;
  searchPlaceholder?: string;
  onChange?: () => void;
}) {
  const list = items as unknown as ResourceLike[];
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");

  const filtered = useMemo(() => {
    if (!q.trim()) return list;
    const s = q.toLowerCase();
    return list.filter((it) =>
      JSON.stringify(it).toLowerCase().includes(s)
    );
  }, [list, q]);

  const openNew = () => {
    const initial: Record<string, unknown> = { ...defaultItem };
    fields.forEach((f) => {
      if (initial[f.key] === undefined) {
        initial[f.key] = f.default !== undefined ? f.default : fieldEmpty(f);
      }
    });
    setForm(initial);
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (rawItem: ResourceLike) => {
    const item = rawItem as Resource;
    const merged: Record<string, unknown> = { ...defaultItem, ...item };
    fields.forEach((f) => {
      if (merged[f.key] === undefined) merged[f.key] = fieldEmpty(f);
    });
    setForm(merged);
    setEditing(item);
    setDialogOpen(true);
  };

  const save = async () => {
    // required validation
    for (const f of fields) {
      if (f.required) {
        const v = form[f.key];
        if (v === undefined || v === null || String(v).trim() === "") {
          setMsg(`"${f.label}" is required.`);
          return;
        }
      }
    }
    setSaving(true);
    setMsg("");
    try {
      const data = { ...form };
      // type coercion
      for (const f of fields) {
        if (f.type === "number") data[f.key] = Number(data[f.key]) || 0;
        if (f.type === "tags" && typeof data[f.key] === "string") {
          data[f.key] = (data[f.key] as string)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }
        if (f.type === "lines" && typeof data[f.key] === "string") {
          data[f.key] = (data[f.key] as string)
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }
      if (!data.slug && typeof data.title === "string") {
        data.slug = slugifyText(data.title);
      }
      data.order = data.order ? Number(data.order) : (editing?.order || items.length + 1);
      if (editing) {
        await dbSet(`${basePath}/${editing.id}`, data);
      } else {
        await dbPush(basePath, data);
      }
      setDialogOpen(false);
      setMsg("");
      onChange?.();
    } catch (err) {
      console.error(err);
      setMsg(`Save failed: ${(err as Error).message}. Check Firebase database rules.`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (rawItem: ResourceLike) => {
    const item = rawItem as Resource;
    const ok = await confirmAction({
      title: `Delete "${String(item[displayField] || item.id)}"?`,
      description: "This permanently removes the record from Firebase Realtime Database. This action cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
      icon: "bi-trash3",
    });
    if (!ok) return;
    setDeleting(item.id);
    try {
      await dbRemove(`${basePath}/${item.id}`);
    } catch (err) {
      await confirmAction({
        title: "Delete failed",
        description: (err as Error).message,
        confirmLabel: "OK",
        cancelLabel: "Close",
        tone: "default",
        icon: "bi-x-octagon",
      });
    } finally {
      setDeleting(null);
    }
  };

  const setVal = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-48 pl-8"
            />
          </div>
          <Button onClick={openNew} className="gap-2">
            <Plus className="size-4" /> Add New
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            Nothing here yet. Click &ldquo;Add New&rdquo; to create the first entry.
          </p>
        ) : (
          <div className="divide-y">
            {filtered.map((item) => (
              <div key={item.id} className="flex items-center gap-3 p-3">
                {thumbField && resolvePath(item, thumbField) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={String(resolvePath(item, thumbField))}
                    alt=""
                    className="size-10 shrink-0 rounded-lg border object-cover"
                  />
                ) : (
                  <div className="grid size-10 shrink-0 place-items-center rounded-lg border bg-muted text-xs text-muted-foreground">
                    <i className="bi-image" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {String(item[displayField] || item.id)}
                  </p>
                  {secondaryField && (
                    <p className="truncate text-xs text-muted-foreground">
                      {String(item[secondaryField] || "")}
                    </p>
                  )}
                </div>
                {/* status chips */}
                <div className="hidden items-center gap-1.5 sm:flex">
                  {"status" in item && (
                    <Badge
                      variant="outline"
                      className={cn(
                        item.status === "draft"
                          ? "text-amber-600"
                          : "text-emerald-600"
                      )}
                    >
                      {String(item.status)}
                    </Badge>
                  )}
                  {"active" in item && (
                    <Badge variant="outline" className={item.active ? "text-emerald-600" : "text-zinc-500"}>
                      {item.active ? "active" : "inactive"}
                    </Badge>
                  )}
                  {"stock" in item && (
                    <Badge variant="outline" className={item.stock === "out" ? "text-destructive" : "text-emerald-600"}>
                      {item.stock === "out" ? "out of stock" : "in stock"}
                    </Badge>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="outline" size="icon" className="size-8" onClick={() => openEdit(item)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 text-destructive hover:text-destructive"
                    onClick={() => remove(item)}
                    disabled={deleting === item.id}
                  >
                    {deleting === item.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* editor dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit" : "Add New"} — {title}</DialogTitle>
            <DialogDescription>
              Changes are saved directly to Firebase Realtime Database.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[60dvh] gap-4 overflow-y-auto py-2 pr-1 sm:grid-cols-2">
            {fields.map((f) => (
              <div
                key={f.key}
                className={cn("space-y-2", f.span === 2 || f.type === "textarea" ? "sm:col-span-2" : "")}
              >
                <Label htmlFor={`rm-${f.key}`}>
                  {f.label}
                  {f.required && <span className="text-destructive"> *</span>}
                </Label>
                {f.type === "textarea" && (
                  <Textarea
                    id={`rm-${f.key}`}
                    rows={4}
                    value={String(form[f.key] ?? "")}
                    onChange={(e) => setVal(f.key, e.target.value)}
                    placeholder={f.placeholder}
                  />
                )}
                {f.type === "text" && (
                  <Input
                    id={`rm-${f.key}`}
                    value={String(form[f.key] ?? "")}
                    onChange={(e) => setVal(f.key, e.target.value)}
                    placeholder={f.placeholder}
                  />
                )}
                {f.type === "number" && (
                  <Input
                    id={`rm-${f.key}`}
                    type="number"
                    step="any"
                    value={String(form[f.key] ?? "")}
                    onChange={(e) => setVal(f.key, e.target.value)}
                    placeholder={f.placeholder}
                  />
                )}
                {f.type === "date" && (
                  <Input
                    id={`rm-${f.key}`}
                    type="date"
                    value={String(form[f.key] ?? "").slice(0, 10)}
                    onChange={(e) => setVal(f.key, e.target.value)}
                  />
                )}
                {f.type === "select" && (
                  <Select
                    id={`rm-${f.key}`}
                    value={String(form[f.key] ?? "")}
                    onChange={(e) => setVal(f.key, e.target.value)}
                  >
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                )}
                {f.type === "switch" && (
                  <div className="flex h-9 items-center">
                    <Switch
                      id={`rm-${f.key}`}
                      checked={Boolean(form[f.key])}
                      onCheckedChange={(v) => setVal(f.key, v)}
                    />
                  </div>
                )}
                {(f.type === "tags" || f.type === "lines") && (
                  <Textarea
                    id={`rm-${f.key}`}
                    rows={f.type === "tags" ? 2 : 4}
                    value={Array.isArray(form[f.key])
                      ? (form[f.key] as string[]).join(f.type === "tags" ? ", " : "\n")
                      : String(form[f.key] ?? "")}
                    onChange={(e) => setVal(f.key, e.target.value)}
                    placeholder={f.placeholder || (f.type === "tags" ? "tag1, tag2, tag3" : "One per line")}
                  />
                )}
                {f.type === "image" && (
                  <ImageField
                    value={Array.isArray(form[f.key])
                      ? String((form[f.key] as string[])[0] ?? "")
                      : String(form[f.key] ?? "")}
                    onChange={(v) =>
                      setVal(
                        f.key,
                        Array.isArray(form[f.key]) ? [v] : v
                      )
                    }
                    multiple={Array.isArray(form[f.key])}
                    listValue={Array.isArray(form[f.key]) ? (form[f.key] as string[]) : undefined}
                    onListChange={(list) => setVal(f.key, list)}
                  />
                )}
                {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
              </div>
            ))}
          </div>
          {msg && <p className="text-sm text-destructive">{msg}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving} className="gap-2">
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saving ? "Saving..." : editing ? "Update" : "Create"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function fieldEmpty(f: FieldDef): unknown {
  switch (f.type) {
    case "switch":
      return false;
    case "number":
      return 0;
    case "tags":
    case "lines":
      return "";
    default:
      return "";
  }
}

/** resolve "a.b.0" style paths on an object */
export function resolvePath(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, part) => {
    if (acc === null || acc === undefined) return undefined;
    if (Array.isArray(acc)) return acc[Number(part)];
    if (typeof acc === "object") return (acc as Record<string, unknown>)[part];
    return undefined;
  }, obj);
}

export function slugifyText(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || `item-${Date.now()}`
  );
}

/* ── image field: upload via GitHub (jsDelivr) or paste a URL ── */
function ImageField({
  value,
  onChange,
  multiple = false,
  listValue,
  onListChange,
}: {
  value: string;
  onChange: (v: string) => void;
  multiple?: boolean;
  listValue?: string[];
  onListChange?: (list: string[]) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");

  const upload = async (file: File) => {
    setUploading(true);
    setErr("");
    try {
      const res = await uploadMediaFile(file, "media");
      if (res.ok && res.url) {
        if (multiple && onListChange && listValue) onListChange([...listValue, res.url]);
        else onChange(res.url);
      } else setErr(res.error || "Upload failed. Configure GitHub credentials first.");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => (multiple && onListChange && listValue ? null : onChange(e.target.value))}
          placeholder="https://... image URL"
          className="flex-1"
          readOnly={multiple}
        />
        <label className="relative shrink-0 cursor-pointer">
          <span className="inline-flex h-9 items-center rounded-lg border px-3 text-sm font-medium hover:bg-accent">
            {uploading ? <Loader2 className="size-4 animate-spin" /> : "Upload"}
          </span>
          <input
            type="file"
            accept="image/*"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
            }}
            disabled={uploading}
          />
        </label>
      </div>
      {multiple && listValue && listValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {listValue.map((img, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="" className="h-14 rounded-lg border object-cover" />
              <button
                type="button"
                onClick={() => onListChange?.(listValue.filter((_, j) => j !== i))}
                className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-destructive text-[10px] text-white"
                aria-label="Remove image"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {!multiple && value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="h-16 rounded-lg border object-cover" />
      )}
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

/* small confirmation icon used after saves */
export function SavedTick({ show }: { show: boolean }) {
  if (!show) return null;
  return <Check className="size-4 text-emerald-600" />;
}
