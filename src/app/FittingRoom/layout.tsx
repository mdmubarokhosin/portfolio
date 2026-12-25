import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "ORREL Fitting Room",
};

export default function FittingRoomLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
