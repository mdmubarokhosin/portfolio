"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { sfxEnabled, setSfxEnabled, playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

/** Theme + sound toggles in the signature round icon-button style. */
function IconBtn({
  onClick,
  label,
  active,
  children,
}: {
  onClick: () => void;
  label: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-8.5 place-items-center rounded-full border border-transparent text-[15px] leading-none transition-all",
        active
          ? "bg-accent text-foreground border-[color-mix(in_srgb,var(--foreground)_12%,transparent)]"
          : "text-muted-foreground hover:text-foreground hover:bg-accent/70"
      )}
      style={{ width: 34, height: 34 }}
    >
      {children}
    </button>
  );
}

export function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted ? resolvedTheme !== "light" : true;
  return (
    <IconBtn
      label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => {
        playSfx("pop");
        setTheme(dark ? "light" : "dark");
      }}
    >
      <i className={dark ? "bi-circle-half" : "bi-circle-half"} aria-hidden />
    </IconBtn>
  );
}

export function SoundToggle() {
  const [on, setOn] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    setOn(sfxEnabled());
    const h = (e: Event) => setOn((e as CustomEvent<boolean>).detail);
    window.addEventListener("sfx-change", h);
    return () => window.removeEventListener("sfx-change", h);
  }, []);
  if (!mounted) return <span className="hidden" />;
  return (
    <IconBtn
      label={on ? "Interface sounds on — click to mute" : "Interface sounds muted — click to unmute"}
      active={on}
      onClick={() => {
        setSfxEnabled(!on);
        if (!on) playSfx("pop");
      }}
    >
      <i className={on ? "bi-volume-up-fill" : "bi-volume-mute-fill"} aria-hidden />
    </IconBtn>
  );
}
