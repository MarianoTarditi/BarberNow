import type { ReactNode } from "react";
import type { Metadata } from "next";

import "@/app/globals.css";
import { env } from "@/src/lib/env";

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
          <header className="topbar">
            <div>
              <p className="eyebrow">MVP de reservas</p>
              <h1>{env.businessName}</h1>
            </div>
            <nav className="topbar__nav">
              <a href="/">Inicio</a>
              <a href="/book">Reservar</a>
              <a href="/admin">Agenda</a>
            </nav>
          </header>
          <main className="page">{children}</main>
        </div>
      </body>
    </html>
  );
}
