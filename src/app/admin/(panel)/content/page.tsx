"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Save, Plus, Trash2, ArrowRight, ArrowLeft } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  useSiteData,
  useCopy,
  useStudioSections,
  dbSet,
  dbPush,
  dbRemove,
  dbSet as setDb,
  useSyncedState,
} from "@/lib/db";
import { ResourceManager, type FieldDef } from "@/components/admin/resource-manager";
import { COPY_GROUPS } from "@/lib/types";
import { DEFAULT_COPY } from "@/lib/defaults";
import type { BeamNode, HomeSections, StudioSection } from "@/lib/types";

/* ── small helpers ─────────────────────────────────────────── */

/**
 * BeamDragCanvas — drag & drop node positioning for the DataFlow beam.
 * Positions are stored as percentages in beam.positions and rendered live
 * on the website as a free-form workflow canvas.
 */
function BeamDragCanvas({
  beam,
  setBeam,
}: {
  beam: HomeSections["beam"];
  setBeam: (patch: Partial<HomeSections["beam"]>) => void;
}) {
  const positions = beam.positions || {};
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragId = useRef<string | null>(null);

  const items = [
    { id: "hub", label: beam.hubLabel || "Hub", hub: true, side: "hub" as const },
    ...(beam.inputs || []).map((n) => ({ id: n.id, label: n.label, hub: false, side: "in" as const })),
    ...(beam.outputs || []).map((n) => ({ id: n.id, label: n.label, hub: false, side: "out" as const })),
  ];

  const setPos = (id: string, x: number, y: number) => {
    setBeam({ positions: { ...positions, [id]: { x: Math.round(x), y: Math.round(y) } } });
  };

  const onPointerDown = (id: string) => (e: React.PointerEvent) => {
    e.preventDefault();
    dragId.current = id;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragId.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(94, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100));
    setPos(dragId.current, x, y);
  };
  const endDrag = () => (dragId.current = null);

  const get = (id: string) => positions[id] || { x: 50, y: 50 };
  const hub = get("hub");

  return (
    <div
      ref={canvasRef}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="relative w-full touch-none rounded-xl border border-dashed border-[var(--frame-outline)] bg-muted/20"
      style={{ aspectRatio: "16 / 9", minHeight: 230 }}
    >
      {/* live connection preview */}
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {items
          .filter((it) => it.id !== "hub")
          .map((it) => {
            const p = get(it.id);
            return (
              <line
                key={`ln-${it.id}`}
                x1={hub.x}
                y1={hub.y}
                x2={p.x}
                y2={p.y}
                stroke="currentColor"
                strokeOpacity={0.25}
                strokeDasharray="3 3"
                strokeWidth={0.5}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
      </svg>

      {items.map((it) => {
        const p = get(it.id);
        return (
          <div
            key={it.id}
            onPointerDown={onPointerDown(it.id)}
            className="absolute cursor-grab touch-none select-none active:cursor-grabbing"
            style={{ left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%, -50%)" }}
          >
            <div
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm ${
                it.hub
                  ? "border-transparent text-white"
                  : it.side === "in"
                    ? "border-[var(--frame-outline)] bg-background"
                    : "border-[color-mix(in_srgb,var(--signal)_45%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)]"
              }`}
              style={it.hub ? { background: "linear-gradient(var(--cta-top), var(--cta-bottom))" } : undefined}
            >
              <i className="bi-arrows-move text-[10px] opacity-70" aria-hidden />
              {it.label.slice(0, 18) || it.id}
            </div>
          </div>
        );
      })}

      <p className="pointer-events-none absolute bottom-1.5 right-2 text-[10px] text-muted-foreground">
        Drag any chip — beams follow on the live site
      </p>
    </div>
  );}

function Field({
  label,
  value,
  onChange,
  textarea,
  rows = 3,
  hint,
  full,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  textarea?: boolean;
  rows?: number;
  hint?: string;
  full?: boolean;
}) {
  return (
    <div className={`space-y-2 ${full ? "sm:col-span-2" : ""}`}>
      <Label>{label}</Label>
      {textarea ? (
        <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function EnabledRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border bg-background px-3 py-2">
      <span className="text-sm font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function SaveBar({ onSave, saving, saved }: { onSave: () => void; saving: boolean; saved: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Button onClick={onSave} disabled={saving} className="gap-2">
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        Save Changes
      </Button>
      {saved && <span className="text-sm text-emerald-600">Saved to Firebase.</span>}
    </div>
  );
}

/* ── identity editor ── */
function IdentityEditor() {
  const site = useSiteData();
  const [form, setForm] = useSyncedState(site.identity);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await dbSet("site/identity", form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full Name" value={form.name || ""} onChange={(v) => setForm({ ...form, name: v })} />
        <Field label="Initials" value={form.initials || ""} onChange={(v) => setForm({ ...form, initials: v })} />
        <Field label="Tagline / Description" value={form.description || ""} onChange={(v) => setForm({ ...form, description: v })} full />
        <Field label="About Summary" value={form.summary || ""} onChange={(v) => setForm({ ...form, summary: v })} textarea rows={4} full />
        <Field label="Avatar URL" value={form.avatarUrl || ""} onChange={(v) => setForm({ ...form, avatarUrl: v })} hint="Upload in Media Library and paste the URL here" />
        <Field label="Website URL" value={form.url || ""} onChange={(v) => setForm({ ...form, url: v })} />
        <Field label="Email" value={form.email || ""} onChange={(v) => setForm({ ...form, email: v })} />
        <Field label="Phone" value={form.phone || ""} onChange={(v) => setForm({ ...form, phone: v })} />
        <Field label="Location" value={form.location || ""} onChange={(v) => setForm({ ...form, location: v })} />
        <Field label="Availability Badge" value={form.availability || ""} onChange={(v) => setForm({ ...form, availability: v })} />
        <Field label="Resume/CV URL" value={form.resumeUrl || ""} onChange={(v) => setForm({ ...form, resumeUrl: v })} full />
      </div>
      <SaveBar onSave={save} saving={saving} saved={saved} />
    </div>
  );
}

/* ── contact page editor ── */
function ContactEditor() {
  const site = useSiteData();
  const [form, setForm] = useSyncedState(site.contact);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await dbSet("site/contact", form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Page Title" value={form.title || ""} onChange={(v) => setForm({ ...form, title: v })} />
        <Field label="Subtitle" value={form.subtitle || ""} onChange={(v) => setForm({ ...form, subtitle: v })} />
        <Field label="Email shown" value={form.email || ""} onChange={(v) => setForm({ ...form, email: v })} />
        <Field label="Phone shown" value={form.phone || ""} onChange={(v) => setForm({ ...form, phone: v })} />
        <Field label="Location shown" value={form.location || ""} onChange={(v) => setForm({ ...form, location: v })} />
      </div>
      <SaveBar onSave={save} saving={saving} saved={saved} />
    </div>
  );
}

/* ── about page editor ── */
function AboutEditor() {
  const site = useSiteData();
  const [form, setForm] = useSyncedState(site.about);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await dbSet("site/about", form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Page Title" value={form.title || ""} onChange={(v) => setForm({ ...form, title: v })} />
        <Field label="Subtitle" value={form.subtitle || ""} onChange={(v) => setForm({ ...form, subtitle: v })} />
        <Field label="Story (markdown)" value={form.story || ""} onChange={(v) => setForm({ ...form, story: v })} textarea rows={8} full />
        <Field label="Page Image URL" value={form.image || ""} onChange={(v) => setForm({ ...form, image: v })} />
      </div>
      <SaveBar onSave={save} saving={saving} saved={saved} />
      <div className="border-t pt-4">
        <ResourceManager
          title="Value Cards"
          basePath="site/about/values"
          items={form.values || []}
          fields={[
            { key: "title", label: "Title", type: "text", required: true },
            { key: "icon", label: "Bootstrap Icon", type: "text", placeholder: "bi-shield-check" },
            { key: "description", label: "Description", type: "textarea", span: 2 },
          ]}
          defaultItem={{ title: "", icon: "bi-check-circle", description: "" }}
          displayField="title"
          secondaryField="description"
        />
      </div>
    </div>
  );
}

/* ── home sections editor (incl. beam) ── */
function HomeEditor() {
  const site = useSiteData();
  const [form, setForm] = useSyncedState<HomeSections>(site.home);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [nodeEditing, setNodeEditing] = useState<{ side: "inputs" | "outputs"; index: number } | null>(null);

  const save = async () => {
    setSaving(true);
    try {
      await dbSet("site/home", form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const beam = form.beam;
  const setBeam = (patch: Partial<HomeSections["beam"]>) =>
    setForm((f) => ({ ...f, beam: { ...f.beam, ...patch } }));

  const setNodes = (side: "inputs" | "outputs", nodes: BeamNode[]) =>
    setBeam({ [side]: nodes } as Partial<HomeSections["beam"]>);

  const NodeRow = ({ side, node, index }: { side: "inputs" | "outputs"; node: BeamNode; index: number }) => {
    const nodes = beam[side] || [];
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
        {node.icon?.startsWith("bi-") ? (
          <i className={`${node.icon} text-lg`} />
        ) : (
          <i className="bi-record-circle text-lg text-muted-foreground" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{node.label}</p>
          <p className="truncate text-[11px] text-muted-foreground">{node.icon || "—"}{node.image ? " · image" : ""}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 text-[11px]"
          onClick={() => setNodeEditing({ side, index })}
        >
          Edit
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="size-7 text-destructive"
          onClick={() => setNodes(side, nodes.filter((_, i) => i !== index))}
        >
          <Trash2 className="size-3" />
        </Button>
      </div>
    );
  };

  const editingNode =
    nodeEditing ? beam[nodeEditing.side]?.[nodeEditing.index] : null;

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="font-semibold">Section Visibility & Titles</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            ["hero", "Hero"],
            ["stats", "Stats Cards"],
            ["about", "About"],
            ["beam", "DataFlow Beam"],
            ["work", "Work Experience"],
            ["education", "Education"],
            ["skills", "Skills"],
            ["projects", "Projects"],
            ["servicesPreview", "Services Preview"],
            ["productsPreview", "Products Preview"],
            ["testimonials", "Testimonials"],
            ["cta", "Call to Action"],
          ].map(([key, label]) => {
            const section = (form as unknown as Record<string, { enabled?: boolean; title?: string }>)[key];
            return (
              <div key={key} className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                <Switch
                  checked={section?.enabled !== false}
                  onCheckedChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      [key]: { ...(f as unknown as Record<string, Record<string, unknown>>)[key], enabled: v },
                    }))
                  }
                />
                <Input
                  value={section?.title || label}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      [key]: {
                        ...(f as unknown as Record<string, Record<string, unknown>>)[key],
                        title: e.target.value,
                      },
                    }))
                  }
                  className="h-8 flex-1"
                />
                <span className="w-24 text-right text-xs text-muted-foreground">{label}</span>
              </div>
            );
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Hero Badge Text"
            value={form.hero?.badge || ""}
            onChange={(v) => setForm((f) => ({ ...f, hero: { ...f.hero, badge: v } }))}
          />
          <Field
            label="CTA Title"
            value={form.cta?.title || ""}
            onChange={(v) => setForm((f) => ({ ...f, cta: { ...f.cta, title: v } }))}
          />
          <Field
            label="CTA Subtitle"
            value={form.cta?.subtitle || ""}
            onChange={(v) => setForm((f) => ({ ...f, cta: { ...f.cta, subtitle: v } }))}
          />
          <Field
            label="CTA Button Label"
            value={form.cta?.buttonLabel || ""}
            onChange={(v) => setForm((f) => ({ ...f, cta: { ...f.cta, buttonLabel: v } }))}
          />
          <Field
            label="CTA Button Link"
            value={form.cta?.buttonHref || ""}
            onChange={(v) => setForm((f) => ({ ...f, cta: { ...f.cta, buttonHref: v } }))}
          />
        </div>
      </section>

      {/* DATAFLOW BEAM CONFIG — merged 3-in-1 AnimatedBeam design */}
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-semibold">
              <i className="bi-broadcast-pin" />
              DataFlow Beam (merged AnimatedBeam design)
            </h3>
            <p className="text-xs text-muted-foreground">
              Inputs → Hub → Outputs with flowing beams, or routing mode with a traveling pulse.
            </p>
          </div>
          <Switch
            checked={beam?.enabled !== false}
            onCheckedChange={(v) => setBeam({ enabled: v })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Section Title" value={beam?.title || ""} onChange={(v) => setBeam({ title: v })} />
          <Field label="Hub Label" value={beam?.hubLabel || ""} onChange={(v) => setBeam({ hubLabel: v })} />
          <Field label="Subtitle" value={beam?.subtitle || ""} onChange={(v) => setBeam({ subtitle: v })} full />
          <Field label="Left Column Title" value={beam?.inputTitle || ""} onChange={(v) => setBeam({ inputTitle: v })} />
          <Field label="Right Column Title" value={beam?.outputTitle || ""} onChange={(v) => setBeam({ outputTitle: v })} />
          <div className="space-y-2">
            <Label>Animation Mode</Label>
            <div className="flex gap-2">
              <Button
                variant={beam?.mode !== "routing" ? "default" : "outline"}
                size="sm"
                className="gap-1.5"
                onClick={() => setBeam({ mode: "flow" })}
              >
                <ArrowRight className="size-3.5" /> Flow (all beams animate)
              </Button>
              <Button
                variant={beam?.mode === "routing" ? "default" : "outline"}
                size="sm"
                className="gap-1.5"
                onClick={() => setBeam({ mode: "routing" })}
              >
                <i className="bi-arrow-repeat text-sm" /> Routing (rotating pulse)
              </Button>
            </div>
          </div>
          {beam?.mode === "routing" && (
            <Field
              label="Routing Interval (ms)"
              value={String(beam?.routingInterval || 1800)}
              onChange={(v) => setBeam({ routingInterval: Number(v) || 1800 })}
            />
          )}
        </div>

        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Input Nodes (max 3)</Label>
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-[11px]"
                disabled={(beam?.inputs?.length || 0) >= 3}
                onClick={() =>
                  setNodes("inputs", [
                    ...(beam.inputs || []),
                    { id: `bi-${Date.now()}`, label: "New Input", icon: "bi-circle" },
                  ])
                }
              >
                <Plus className="size-3" /> Add
              </Button>
            </div>
            {(beam?.inputs || []).map((n, i) => (
              <NodeRow key={n.id || i} side="inputs" node={n} index={i} />
            ))}
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Output Nodes (max 3)</Label>
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-[11px]"
                disabled={(beam?.outputs?.length || 0) >= 3}
                onClick={() =>
                  setNodes("outputs", [
                    ...(beam.outputs || []),
                    { id: `bo-${Date.now()}`, label: "New Output", icon: "bi-circle" },
                  ])
                }
              >
                <Plus className="size-3" /> Add
              </Button>
            </div>
            {(beam?.outputs || []).map((n, i) => (
              <NodeRow key={n.id || i} side="outputs" node={n} index={i} />
            ))}
          </div>
        </div>

        {/* free-layout drag & drop positioning */}
        <div className="space-y-3 rounded-xl border border-dashed p-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label className="flex items-center gap-1.5">
                <i className="bi-arrows-move text-sm" /> Free layout — drag &amp; drop nodes
              </Label>
              <p className="text-xs text-muted-foreground">
                Place every node anywhere on the canvas — the website draws a real-life workflow with beams that follow.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {beam?.positions && Object.keys(beam.positions).length > 0 && (
                <Button variant="outline" size="sm" onClick={() => setBeam({ positions: undefined })}>
                  Reset to columns
                </Button>
              )}
              <Button
                size="sm"
                variant={beam?.positions && Object.keys(beam.positions).length > 0 ? "default" : "outline"}
                onClick={() => {
                  const pos: Record<string, { x: number; y: number }> = { hub: { x: 50, y: 50 } };
                  (beam?.inputs || []).forEach((n, i) => {
                    pos[n.id] = { x: 12, y: 22 + i * 28 };
                  });
                  (beam?.outputs || []).forEach((n, i) => {
                    pos[n.id] = { x: 88, y: 22 + i * 28 };
                  });
                  setBeam({ positions: pos });
                }}
              >
                <Plus className="size-3.5" /> {beam?.positions && Object.keys(beam.positions).length > 0 ? "Re-place nodes" : "Enable free layout"}
              </Button>
            </div>
          </div>
          {beam?.positions && Object.keys(beam.positions).length > 0 && <BeamDragCanvas beam={beam} setBeam={setBeam} />}
        </div>
      </section>

      <SaveBar onSave={save} saving={saving} saved={saved} />

      {/* node edit dialog */}
      {nodeEditing && editingNode && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setNodeEditing(null)}>
          <div className="w-full max-w-md space-y-4 rounded-xl border bg-background p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">
              Edit {nodeEditing.side === "inputs" ? "Input" : "Output"} Node
            </h3>
            <Field
              label="Label"
              value={editingNode.label || ""}
              onChange={(v) =>
                setNodes(nodeEditing.side, (beam[nodeEditing.side] || []).map((n, i) =>
                  i === nodeEditing.index ? { ...n, label: v } : n
                ))
              }
            />
            <Field
              label="Bootstrap Icon (bi-...)"
              value={editingNode.icon || ""}
              onChange={(v) =>
                setNodes(nodeEditing.side, (beam[nodeEditing.side] || []).map((n, i) =>
                  i === nodeEditing.index ? { ...n, icon: v } : n
                ))
              }
            />
            <Field
              label="Image URL (optional, overrides icon)"
              value={editingNode.image || ""}
              onChange={(v) =>
                setNodes(nodeEditing.side, (beam[nodeEditing.side] || []).map((n, i) =>
                  i === nodeEditing.index ? { ...n, image: v } : n
                ))
              }
            />
            <Button className="w-full" onClick={() => setNodeEditing(null)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── navbar + socials editors ── */
const navFields: FieldDef[] = [
  { key: "label", label: "Label", type: "text", required: true },
  { key: "href", label: "Link", type: "text", required: true, placeholder: "/about or https://..." },
  { key: "icon", label: "Bootstrap Icon", type: "text", placeholder: "bi-house-door" },
  { key: "enabled", label: "Visible", type: "switch" },
];

const socialFields: FieldDef[] = [
  { key: "name", label: "Name", type: "text", required: true },
  { key: "url", label: "URL", type: "text", required: true },
  { key: "icon", label: "Bootstrap Icon", type: "text", placeholder: "bi-github" },
  { key: "navbar", label: "Show in header", type: "switch" },
  { key: "enabled", label: "Visible", type: "switch" },
];

/* ── UI Texts A→Z editor ─────────────────────────────────── */

function CopyEditor() {
  const remote = useCopy();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const [q, setQ] = useState("");

  /* draft value shown in the input: remote override if set, else default */
  const valueOf = (key: string) => {
    if (key in draft) return draft[key];
    const remoteVal = remote[key] ?? "";
    return remoteVal !== "" ? remoteVal : DEFAULT_COPY[key] ?? "";
  };
  const isOverridden = (key: string) =>
    remote[key] !== undefined && remote[key] !== "" && remote[key] !== DEFAULT_COPY[key];

  const setVal = (key: string, v: string) => {
    setDraft((d) => ({ ...d, [key]: v }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(draft)) {
        const base = DEFAULT_COPY[k] ?? "";
        const remoteVal = remote[k] ?? "";
        const effective = remoteVal !== "" ? remoteVal : base;
        if (v !== effective) payload[k] = v; // store only deviations
      }
      /* merge into the existing node so other overrides are kept */
      const next: Record<string, string> = {};
      for (const g of COPY_GROUPS) {
        for (const { key } of g.keys) {
          const remoteVal = remote[key];
          if (remoteVal !== undefined && remoteVal !== "" && remoteVal !== DEFAULT_COPY[key]) {
            next[key] = remoteVal;
          }
        }
      }
      for (const [k, v] of Object.entries(payload)) {
        if (v === DEFAULT_COPY[k]) delete next[k];
        else next[k] = v;
      }
      await dbSet("settings/copy", next);
      setDraft({});
      setDirty(false);
      setSavedAt(Date.now());
    } finally {
      setSaving(false);
    }
  };

  const resetKey = async (key: string) => {
    const next: Record<string, string> = {};
    for (const g of COPY_GROUPS) {
      for (const { key: k } of g.keys) {
        const remoteVal = remote[k];
        if (remoteVal !== undefined && remoteVal !== "" && remoteVal !== DEFAULT_COPY[k] && k !== key) {
          next[k] = remoteVal;
        }
      }
    }
    await dbSet("settings/copy", next);
    setDraft((d) => {
      const nd = { ...d };
      delete nd[key];
      return nd;
    });
  };

  const needle = q.trim().toLowerCase();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="field-icon !min-h-[38px] w-56">
            <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter texts..." />
          </div>
          <Badge variant="outline" className="h-6">
            {COPY_GROUPS.reduce((n, g) => n + g.keys.length, 0)} keys
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {savedAt > 0 && !dirty && (
            <span className="text-[12px] text-emerald-500">Saved — live on the website</span>
          )}
          <Button onClick={save} disabled={saving || !dirty} className="gap-2">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save all texts
          </Button>
        </div>
      </div>
      <p className="text-[12px] text-muted-foreground">
        Every label, heading, subtitle and button of the public website. Clear a field to restore
        the built-in default. Changes go live instantly after saving.
      </p>

      {COPY_GROUPS.map((g) => {
        const keys = g.keys.filter(
          ({ key, label }) =>
            !needle || key.toLowerCase().includes(needle) || label.toLowerCase().includes(needle)
        );
        if (!keys.length) return null;
        return (
          <div key={g.group} className="admin-card p-5">
            <h3 className="mb-4 flex items-center gap-2 text-[14px] font-bold">
              <i className="bi-input-cursor-text text-[var(--signal)]" aria-hidden /> {g.group}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {keys.map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-[12px] text-muted-foreground">{label}</Label>
                    {isOverridden(key) && (
                      <button
                        type="button"
                        onClick={() => resetKey(key)}
                        title="Reset to default"
                        className="text-[10.5px] text-muted-foreground hover:text-[var(--signal)]"
                      >
                        reset
                      </button>
                    )}
                  </div>
                  <Input value={valueOf(key)} onChange={(e) => setVal(key, e.target.value)} placeholder={DEFAULT_COPY[key] ?? ""} />
                  <p className="font-mono text-[10px] text-muted-foreground/70">{key}</p>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── main page ── */
export default function AdminContentPage() {
  const site = useSiteData();
  const studioSections = useStudioSections();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">Site Content</h1>
        <p className="text-sm text-muted-foreground">
          Every piece of text, every section, every node of the website — editable here.
        </p>
      </div>

      <Tabs defaultValue="identity">
        <TabsList className="flex-wrap">
          <TabsTrigger value="identity">Identity</TabsTrigger>
          <TabsTrigger value="home">Home Sections</TabsTrigger>
          <TabsTrigger value="about">About Page</TabsTrigger>
          <TabsTrigger value="contact">Contact Page</TabsTrigger>
          <TabsTrigger value="navbar">Navbar</TabsTrigger>
          <TabsTrigger value="socials">Socials</TabsTrigger>
          <TabsTrigger value="skills">Skills</TabsTrigger>
          <TabsTrigger value="experiences">Experience</TabsTrigger>
          <TabsTrigger value="education">Education</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="testimonials">Testimonials</TabsTrigger>
          <TabsTrigger value="studio">More from Studio</TabsTrigger>
          <TabsTrigger value="copy">UI Texts A→Z</TabsTrigger>
        </TabsList>

        <TabsContent value="identity" className="pt-4">
          <IdentityEditor />
        </TabsContent>

        <TabsContent value="studio" className="pt-4">
          <ResourceManager
            title="More from the studio"
            description="The showcase cards under “More from the studio” on the home page — add, edit, reorder and delete freely."
            basePath="studio-sections"
            items={studioSections}
            fields={[
              { key: "title", label: "Title", type: "text", required: true, placeholder: "Maison" },
              { key: "category", label: "Category", type: "text", placeholder: "Ecommerce" },
              { key: "description", label: "Card description", type: "textarea", span: 2, placeholder: "A clean, stylish shopping app where…" },
              { key: "details", label: "Long brief (concept notes)", type: "textarea", span: 2, hint: "Shown nowhere on the card — keeps the full concept for future edits" },
              { key: "href", label: "Live link", type: "text", placeholder: "https://… (optional)" },
              { key: "icon", label: "Bootstrap Icon", type: "text", placeholder: "bi-bag-heart" },
              { key: "image", label: "Cover Image", type: "image", span: 2 },
              { key: "enabled", label: "Visible", type: "switch" },
            ]}
            defaultItem={{ title: "", category: "", description: "", details: "", href: "", icon: "bi-collection-play", image: "", enabled: true }}
            displayField="title"
            secondaryField="category"
            thumbField="image"
          />
        </TabsContent>

        <TabsContent value="copy" className="pt-4">
          <CopyEditor />
        </TabsContent>

        <TabsContent value="home" className="pt-4">
          <HomeEditor />
        </TabsContent>

        <TabsContent value="about" className="pt-4">
          <AboutEditor />
        </TabsContent>

        <TabsContent value="contact" className="pt-4">
          <ContactEditor />
        </TabsContent>

        <TabsContent value="navbar" className="pt-4">
          <ResourceManager
            title="Navbar Links"
            description="Multi-page navigation — the header and mobile menu."
            basePath="site/navbar"
            items={site.navbar}
            fields={navFields}
            defaultItem={{ label: "", href: "/", icon: "bi-link-45deg", enabled: true }}
            displayField="label"
            secondaryField="href"
          />
        </TabsContent>

        <TabsContent value="socials" className="pt-4">
          <ResourceManager
            title="Social Links"
            description="Shown in the footer, contact page and the bottom dock."
            basePath="site/socials"
            items={site.socials}
            fields={socialFields}
            defaultItem={{ name: "", url: "https://", icon: "bi-globe", navbar: false, enabled: true }}
            displayField="name"
            secondaryField="url"
          />
        </TabsContent>

        <TabsContent value="skills" className="pt-4">
          <ResourceManager
            title="Skills"
            basePath="skills"
            items={site.skills}
            fields={[
              { key: "name", label: "Skill Name", type: "text", required: true },
              { key: "icon", label: "Bootstrap Icon", type: "text", placeholder: "bi-lightning-charge" },
              { key: "image", label: "Image URL (optional)", type: "image", span: 2, hint: "Overrides the icon if set" },
            ]}
            defaultItem={{ name: "", icon: "bi-check-circle", image: "" }}
            displayField="name"
            secondaryField="icon"
          />
        </TabsContent>

        <TabsContent value="experiences" className="pt-4">
          <ResourceManager
            title="Work Experience"
            basePath="experiences"
            items={site.experiences}
            fields={[
              { key: "title", label: "Job Title", type: "text", required: true },
              { key: "company", label: "Company", type: "text", required: true },
              { key: "href", label: "Company URL", type: "text" },
              { key: "start", label: "Start", type: "text", placeholder: "2021" },
              { key: "end", label: "End", type: "text", placeholder: "Present" },
              { key: "description", label: "Description", type: "textarea", span: 2 },
              { key: "badges", label: "Badges (comma separated)", type: "tags", span: 2 },
              { key: "logoUrl", label: "Logo URL", type: "image", span: 2 },
            ]}
            defaultItem={{ title: "", company: "", href: "", start: "", end: "Present", description: "", badges: [], logoUrl: "" }}
            displayField="title"
            secondaryField="company"
            thumbField="logoUrl"
          />
        </TabsContent>

        <TabsContent value="education" className="pt-4">
          <ResourceManager
            title="Education"
            basePath="education"
            items={site.education}
            fields={[
              { key: "school", label: "School / Institution", type: "text", required: true },
              { key: "degree", label: "Degree / Program", type: "text", required: true },
              { key: "start", label: "Start", type: "text" },
              { key: "end", label: "End", type: "text", placeholder: "Present" },
              { key: "href", label: "Link", type: "text" },
              { key: "logoUrl", label: "Logo URL", type: "image", span: 2 },
            ]}
            defaultItem={{ school: "", degree: "", start: "", end: "Present", href: "", logoUrl: "" }}
            displayField="school"
            secondaryField="degree"
            thumbField="logoUrl"
          />
        </TabsContent>

        <TabsContent value="projects" className="pt-4">
          <ResourceManager
            title="Projects"
            basePath="projects"
            items={site.projects}
            fields={[
              { key: "title", label: "Project Title", type: "text", required: true },
              { key: "category", label: "Category", type: "text", placeholder: "Web Platform" },
              { key: "description", label: "Description (markdown)", type: "textarea", span: 2 },
              { key: "link", label: "Live Link", type: "text" },
              { key: "dates", label: "Dates", type: "text", placeholder: "2023 — Present" },
              { key: "tags", label: "Tags (comma separated)", type: "tags", span: 2 },
              { key: "image", label: "Cover Image", type: "image", span: 2 },
              { key: "video", label: "Video URL (optional, overrides image)", type: "text", span: 2 },
              { key: "featured", label: "Featured", type: "switch" },
            ]}
            defaultItem={{ title: "", category: "", description: "", link: "", dates: "", tags: [], image: "", video: "", featured: false }}
            displayField="title"
            secondaryField="category"
            thumbField="image"
          />
        </TabsContent>

        <TabsContent value="testimonials" className="pt-4">
          <ResourceManager
            title="Testimonials"
            basePath="testimonials"
            items={site.testimonials}
            fields={[
              { key: "name", label: "Name", type: "text", required: true },
              { key: "role", label: "Role / Company", type: "text" },
              { key: "quote", label: "Quote", type: "textarea", span: 2 },
              { key: "avatar", label: "Avatar URL", type: "image", span: 2 },
            ]}
            defaultItem={{ name: "", role: "", quote: "", avatar: "" }}
            displayField="name"
            secondaryField="role"
            thumbField="avatar"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
