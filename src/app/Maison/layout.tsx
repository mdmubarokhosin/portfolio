import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { absolute: "Maison Edit — Build Your Look" },
};

export default function MaisonLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
