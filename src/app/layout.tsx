import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "MultiModalNet · Multi-Messenger BSM Inference",
  description:
    "Federated Bayesian neural inference fusing 21 cm, NANOGrav SGWB, multi-messenger and collider data with a Neural RGE Layer.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#070b16] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
