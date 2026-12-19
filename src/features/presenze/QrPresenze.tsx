import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Logo } from "@/components/Logo";
import { visibleSeats } from "./aula";
import { useRoom, useSeatStatus } from "./use-presenze";

/** The screen the class scans to register attendance. Shows no names. */
export function QrPresenze({ code }: { code: string }) {
  const session = useSessionByCode(code);
  const s = session.data;
  const room = useRoom(s?.id);
  const status = useSeatStatus(s?.id);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/presenze/${code}`;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-stage px-6 py-10 text-center">
      <Logo className="text-xl" />
      {session.isLoading ? <p className="mt-10 text-xl">Caricamento…</p> : !s ? <p className="mt-10 text-xl">Sessione {code} non trovata.</p> : (
        <>
          <h1 className="mt-8 font-display text-4xl font-bold">Presenze</h1>
          <p className="mt-2 text-xl text-muted-foreground">Inquadra il codice, scrivi cognome e nome e tocca il tuo banco</p>
          <div className="mt-8 rounded-3xl bg-paper p-6 shadow-2xl">{origin && <QRCodeSVG value={url} size={380} level="M" />}</div>
          <p className="mt-6 font-display text-5xl font-bold tracking-[0.3em]">{code}</p>
          <p className="mt-3 text-lg text-muted-foreground">{origin.replace(/^https?:\/\//, "")}/presenze/{code}</p>
          {room.data && !room.data.published
            ? <p className="mt-6 text-xl font-semibold text-warning">Presenze non ancora aperte</p>
            : room.data && status.data && <p className="mt-6 text-2xl font-semibold">Presenti: {status.data.taken.length} / {visibleSeats(room.data.hidden_seats).length}</p>}
        </>
      )}
    </main>
  );
}
