"use client";

import { useMemo, useState } from "react";
import { Loader2, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useUsers, useOrders, useAdmins, formatMoney, formatDate, dbRemove, dbSet, dbUpdate, dbGet } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useStoreSettings } from "@/lib/db";
import { confirmAction } from "@/components/ui/alert-dialog";

export default function AdminUsersPage() {
  const users = useUsers();
  const orders = useOrders();
  const admins = useAdmins();
  const store = useStoreSettings();
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const list = useMemo(() => {
    const arr = Object.values(users).sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
    if (!q.trim()) return arr;
    const s = q.toLowerCase();
    return arr.filter(
      (u) =>
        (u.name || "").toLowerCase().includes(s) ||
        (u.email || "").toLowerCase().includes(s) ||
        u.uid.toLowerCase().includes(s)
    );
  }, [users, q]);

  const orderCount = (uid: string) =>
    Object.values(orders).filter((o) => o.userId === uid).length;
  const spent = (uid: string) =>
    Object.values(orders)
      .filter((o) => o.userId === uid && o.status === "completed")
      .reduce((s, o) => s + (o.total || 0), 0);

  const toggleAdmin = async (uid: string, email: string, name: string, isAdmin: boolean) => {
    setBusy(uid);
    try {
      if (isAdmin) {
        await dbRemove(`admins/${uid}`);
      } else {
        await dbSet(`admins/${uid}`, {
          uid,
          name,
          email,
          role: "admin",
          createdAt: Date.now(),
          createdBy: me?.uid || "",
        });
      }
    } finally {
      setBusy(null);
    }
  };

  const removeUser = async (uid: string) => {
    const ok = await confirmAction({
      title: "Delete this customer profile?",
      description: "The profile is removed from the database. The Firebase Auth record is not deleted.",
      confirmLabel: "Delete profile",
      tone: "danger",
      icon: "bi-person-x",
    });
    if (!ok) return;
    setBusy(uid);
    try {
      await dbRemove(`users/${uid}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">Customers</h1>
        <p className="text-sm text-muted-foreground">
          Registered users, their order activity and admin permissions.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search customers..."
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {list.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No customers registered yet.
          </p>
        ) : (
          <div className="divide-y">
            {list.map((u) => {
              const isAdmin = !!admins[u.uid];
              const isDefaultAdmin = admins[u.uid]?.role === "default";
              return (
                <div key={u.uid} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold">
                    {(u.name || u.email || "U").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-40 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      {u.name || "Unnamed"}
                      {isAdmin && (
                        <Badge variant="outline" className="text-violet-600">
                          {isDefaultAdmin ? "default admin" : "admin"}
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email} · joined {formatDate(u.createdAt)}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold tabular-nums">
                      {orderCount(u.uid)} orders · {formatMoney(spent(u.uid), store.currencySymbol)}
                    </p>
                    <p className="text-muted-foreground">{u.phone || u.city || ""}</p>
                  </div>
                  <div className="flex gap-1">
                    {u.uid !== me?.uid && !isDefaultAdmin && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={busy === u.uid}
                        onClick={() => toggleAdmin(u.uid, u.email, u.name, isAdmin)}
                      >
                        {busy === u.uid && <Loader2 className="size-3.5 animate-spin" />}
                        {isAdmin ? "Revoke Admin" : "Make Admin"}
                      </Button>
                    )}
                    {u.uid !== me?.uid && (
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive"
                        onClick={() => removeUser(u.uid)}
                        disabled={busy === u.uid}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Admin permissions are stored in the <code>admins</code> node. The DEFAULT admin
        (first registered) cannot be revoked here — this protects the circle: if all admins
        were ever removed, /admin would show the first-admin registration again.
      </p>
    </div>
  );
}
