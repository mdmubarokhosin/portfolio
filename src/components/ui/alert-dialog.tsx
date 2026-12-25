"use client";

/**
 * AlertDialog-style confirmation dialogs for every destructive or important
 * action (delete, cancel, restore, sign-out…). Matches the site design and
 * shadcn's AlertDialog behaviour: modal, focus-trapped, Esc = cancel.
 *
 * Usage (anywhere in the client tree):
 *   const ok = await confirmAction({
 *     title: "Delete this product?",
 *     description: "This removes it from the store permanently.",
 *     confirmLabel: "Delete",
 *     tone: "danger",
 *   });
 *   if (!ok) return;
 *
 * `ConfirmHost` is mounted once in the root layout.
 */

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { playSfx } from "@/lib/sfx";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  /** Optional icon class (bootstrap icons), defaults per tone. */
  icon?: string;
}

/* ── imperative bridge ────────────────────────────────────────────────────── */

let emit: ((o: ConfirmOptions) => void) | null = null;
let pendingResolve: ((ok: boolean) => void) | null = null;

export function confirmAction(opts: ConfirmOptions): Promise<boolean> {
  if (!emit) {
    // No host mounted (e.g. outside the provider tree) — native fallback.
    const ok =
      typeof window !== "undefined" &&
      window.confirm(`${opts.title}${opts.description ? `\n\n${opts.description}` : ""}`);
    return Promise.resolve(ok);
  }
  return new Promise<boolean>((resolve) => {
    pendingResolve = resolve;
    emit!(opts);
  });
}

function resolveOnce(ok: boolean) {
  const r = pendingResolve;
  pendingResolve = null;
  r?.(ok);
}

/* ── host component (mount once in the root layout) ──────────────────────── */

export function ConfirmHost() {
  const [state, setState] = React.useState<ConfirmOptions | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    emit = (opts) => {
      setState(opts);
      setOpen(true);
    };
    return () => {
      emit = null;
      resolveOnce(false);
    };
  }, []);

  const finish = (ok: boolean) => {
    setOpen(false);
    if (ok) playSfx("pop");
    resolveOnce(ok);
  };

  const danger = state?.tone === "danger";

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setOpen(false);
          resolveOnce(false);
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-[81] grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-[var(--frame-outline)] bg-[var(--surface)] p-6 shadow-[0_24px_70px_-24px_rgb(0_0_0/0.6)] duration-200 sm:max-w-md",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          )}
        >
          {state ? (
            <div className="flex gap-4">
              <span
                className={cn(
                  "grid size-11 shrink-0 place-items-center rounded-full text-[18px]",
                  danger
                    ? "bg-[color-mix(in_srgb,var(--signal)_12%,transparent)] text-[var(--signal)]"
                    : "bg-accent text-foreground"
                )}
                aria-hidden
              >
                <i className={state.icon || (danger ? "bi-exclamation-triangle" : "bi-question-circle")} />
              </span>
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title asChild>
                  <h2 className="font-display text-[16px] font-bold leading-snug">{state.title}</h2>
                </DialogPrimitive.Title>
                {state.description ? (
                  <DialogPrimitive.Description asChild>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                      {state.description}
                    </p>
                  </DialogPrimitive.Description>
                ) : null}
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <DialogPrimitive.Close asChild>
                    <button type="button" className="btn-frame small" autoFocus>
                      {state.cancelLabel || "Cancel"}
                    </button>
                  </DialogPrimitive.Close>
                  <button
                    type="button"
                    className={cn("small justify-center", danger ? "btn-danger" : "btn-cta")}
                    onClick={() => finish(true)}
                  >
                    {state.confirmLabel || "Confirm"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
