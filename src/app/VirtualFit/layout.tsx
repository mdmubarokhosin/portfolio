import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { absolute: "VirtualFit: Spatial Try-On" },
};

export default function VirtualFitLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
