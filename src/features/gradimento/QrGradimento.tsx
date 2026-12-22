/**
 * File:        QrGradimento.tsx
 * Percorso:    src/features/gradimento/QrGradimento.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Schermata da proiettare su LIM o schermo esteso: QR gigante e contatore anonimo.
 */
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Logo } from "@/components/Logo";
import { useGradimento } from "./use-gradimento";

export function QrGradimento({ code }: { code: string }) {
  const session = useSessionByCode(code);
  const s = session.data;
  const g = useGradimento(s?.id);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/gradimento/${code}`;

  const schede = g.data?.schede.length ?? 0;
  const presenti = g.data?.presenti.length ?? 0;
  const aperto = g.data?.aperto ?? false;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-stage px-6 py-10 text-center text-foreground">
      <Logo className="text-xl" />
      {session.isLoading ? (
        <p className="mt-10 text-xl">Caricamento…</p>
      ) : !s ? (
        <p className="mt-10 text-xl">Sessione {code} non trovata.</p>
      ) : (
        <>
          <h1 className="mt-8 font-display text-4xl font-bold">Questionario di Gradimento</h1>
          <p className="mt-2 text-xl text-muted-foreground">
            Inquadra il codice con lo smartphone e rispondi alle domande
          </p>
          <div className="mt-8 rounded-3xl bg-paper p-6 shadow-2xl">
            {origin && <QRCodeSVG value={url} size={380} level="M" />}
          </div>
          <p className="mt-6 font-display text-5xl font-bold tracking-[0.3em]">{code}</p>
          <p className="mt-3 text-lg text-muted-foreground">
            {origin.replace(/^https?:\/\//, "")}/gradimento/{code}
          </p>
          {!aperto ? (
            <p className="mt-6 text-xl font-semibold text-warning">
              Gradimento non ancora aperto dal formatore
            </p>
          ) : (
            <p className="mt-6 text-2xl font-semibold">
              Compilati: {schede} / {presenti}
            </p>
          )}
        </>
      )}
    </main>
  );
}
