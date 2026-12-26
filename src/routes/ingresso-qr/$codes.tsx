/* File: src/routes/ingresso-qr/$codes.tsx | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: secondo schermo con il QR unico */
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/ingresso-qr/$codes")({ component: Pagina });

function Pagina() {
  const { codes } = Route.useParams();
  const nome = { p: "Presenze", t: "Test", g: "Gradimento" }[codes.split("-")[2] ?? "t"] ?? "Test";
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-stage p-6 text-center text-foreground">
      <Logo className="text-xl" />
      <h1 className="font-display text-4xl font-bold">{nome}: inquadra e scrivi cognome e nome</h1>
      <div className="rounded-3xl bg-paper p-5">
        <ClientOnly>
          <QRCodeSVG value={`${typeof window === "undefined" ? "" : window.location.origin}/ingresso/${codes}`} size={340} level="M" />
        </ClientOnly>
      </div>
    </main>
  );
}
