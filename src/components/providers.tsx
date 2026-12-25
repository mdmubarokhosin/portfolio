"use client";

import { CartProvider } from "@/lib/db";
import { AuthProvider } from "@/lib/auth";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import SocialDock from "@/components/social-dock";
import AnnouncementBar from "@/components/announcement-bar";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmHost } from "@/components/ui/alert-dialog";
import { initAnalytics } from "@/lib/firebase";
import { useEffect } from "react";

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initAnalytics();
  }, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="dark">
      <TooltipProvider delayDuration={0}>
        <AuthProvider>
          <CartProvider>
            <div className="relative z-10 flex min-h-dvh flex-col">
              <AnnouncementBar />
              <SiteHeader />
              <div className="flex-1">{children}</div>
              <SiteFooter />
            </div>
            <SocialDock />
            {/* AlertDialog-style confirmation dialogs for destructive actions */}
            <ConfirmHost />
          </CartProvider>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
