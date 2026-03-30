import type { ReactNode } from "react";
import type { Metadata } from "next";

import "@/app/globals.css";
import { env } from "@/src/lib/env";
import { Topbar } from "@/src/ui/layout/topbar";

export const metadata: Metadata = {
  title: `${env.businessName} | Turnos online`,
  description:
    "Sistema de reservas para peluquería con booking público y agenda admin.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body>
        <div className="shell">
          <Topbar businessName={env.businessName} />
          <main className="page">{children}</main>
        </div>
      </body>
    </html>
  );
}
