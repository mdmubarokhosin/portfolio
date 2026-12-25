"use client";

import { useState } from "react";
import { Mail, MailOpen, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useMessages, formatDate, dbUpdate, dbRemove } from "@/lib/db";
import type { Message } from "@/lib/types";
import { confirmAction } from "@/components/ui/alert-dialog";

export default function AdminMessagesPage() {
  const messages = useMessages();
  const [q, setQ] = useState("");
  const [viewing, setViewing] = useState<Message | null>(null);

  const list = Object.values(messages)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .filter((m) =>
      q.trim()
        ? (m.name + m.email + (m.subject || "") + m.message).toLowerCase().includes(q.toLowerCase())
        : true
    );
  const unread = Object.values(messages).filter((m) => !m.read).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Messages</h1>
          <p className="text-sm text-muted-foreground">
            Contact form submissions — {unread} unread.
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search messages..."
            className="w-64 pl-8"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {list.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No messages yet. They arrive from the contact form.
          </p>
        ) : (
          <div className="divide-y">
            {list.map((m) => (
              <button
                key={m.id}
                className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-accent/40"
                onClick={async () => {
                  setViewing(m);
                  if (!m.read) await dbUpdate(`messages/${m.id}`, { read: true });
                }}
              >
                {m.read ? (
                  <MailOpen className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <Mail className="size-4 shrink-0 text-primary" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    {m.name}
                    {!m.read && <Badge className="h-5 px-1.5 text-[10px]">new</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {m.email} · {m.subject || "(no subject)"}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDate(m.createdAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!viewing} onOpenChange={(v) => !v && setViewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{viewing?.subject || "Message"}</DialogTitle>
            <DialogDescription>
              From {viewing?.name} ({viewing?.email}) ·{" "}
              {viewing ? formatDate(viewing.createdAt) : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="whitespace-pre-wrap rounded-lg border bg-background p-4 text-sm">
            {viewing?.message}
          </p>
          <div className="flex justify-end gap-2">
            <Button asChild variant="outline">
              <a href={`mailto:${viewing?.email}?subject=Re: ${viewing?.subject || "your message"}`}>
                Reply by Email
              </a>
            </Button>
            <Button
              variant="outline"
              className="gap-2 text-destructive hover:text-destructive"
              onClick={async () => {
                if (!viewing) return;
                const ok = await confirmAction({
                  title: "Delete this message?",
                  description: "The message is permanently removed from the inbox. This cannot be undone.",
                  confirmLabel: "Delete",
                  tone: "danger",
                  icon: "bi-envelope-x",
                });
                if (!ok) return;
                await dbRemove(`messages/${viewing.id}`);
                setViewing(null);
              }}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
