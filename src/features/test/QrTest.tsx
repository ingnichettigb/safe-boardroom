/** Secondo schermo: QR, timer a ritroso e contatore (senza nomi né punteggi). */
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "@/components/Logo";
import { useSessionByCode } from "@/hooks/use-session-data";
import { formatClock } from "@/lib/safeboard";
import { useRestante, useStato, useTest } from "./use-test";
import { NOME_CORSO } from "./tipi";

export function QrTest({ code }: { code: string }) {
  const s = useSessionByCode(code).data;
  const g = useTest(s?.id).data;
  const scarto = useStato(s?.id, "00000000-0000-0000-0000-000000000000").data?.scarto;
  const restante = useRestante(g?.test?.timer_ends_at, scarto);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stage p-6 text-center text-foreground">
      <Logo className="text-xl" />
      <h1 className="font-display text-4xl font-bold">
        Test finale {g?.test && `· ${NOME_CORSO[g.test.kind]}`}
      </h1>
      {restante !== null && (
        <p className={`font-display text-7xl font-bold tabular-nums ${restante < 60000 ? "text-destructive" : ""}`}>
          {restante === 0 ? "Tempo scaduto" : formatClock(restante)}
        </p>
      )}
      <div className="rounded-3xl bg-paper p-5">
        {origin && <QRCodeSVG value={`${origin}/test/${code}`} size={340} level="M" />}
      </div>
      <p className="font-display text-5xl font-bold tracking-[0.3em]">{code}</p>
      <p className="text-2xl font-semibold">
        {g?.test?.is_open ? `Consegnati: ${g.schede.filter((x) => x.kind === g.test?.kind).length} / ${g.presenti.length}` : "Test non ancora aperto"}
      </p>
    </main>
  );
}
