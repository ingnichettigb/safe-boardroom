/* ==========================================================================
 * Titolo:         ModuloIdentita.tsx
 * Revisione:      02
 * Data revisione: 23/12/2026 19:45
 * Percorso:       src/features/test/identita/ModuloIdentita.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Telefono: ingresso al test (nome, attesa, conferma dati).
 * Modifiche:      Riscritto: solo cognome e nome, blocco, conferma dopo sblocco, QR di emergenza, partenza col banco.
 * ========================================================================== */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { leggi } from "@/features/ingresso/memoria";
import { dbAccesso } from "./db";

type Accesso = { status: string; last_name?: string; first_name?: string; fiscal_code?: string; birth_date?: string; birth_place?: string } | null;
type Props = { sessionId: string; token: string; seated: boolean; onFatto: () => void };

export function ModuloIdentita({ sessionId, token, seated, onFatto }: Props) {
  const [last, setLast] = useState(() => leggi("safeboard-cognome"));
  const [first, setFirst] = useState(() => leggi("safeboard-nome"));
  const [messaggio, setMessaggio] = useState("");
  const [busy, setBusy] = useState(false);
  const sos = new URLSearchParams(window.location.search).get("sos") ?? "";
  const args = { _session_id: sessionId, _participant_token: token };
  const q = useQuery({
    queryKey: ["test-accesso", sessionId, token],
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await dbAccesso().rpc("test_access", args);
      if (error) throw error;
      return data as Accesso;
    },
  });
  const stato = q.data?.status;
  useEffect(() => {
    if (stato === "ok" || stato === "da_associare") onFatto();
  }, [stato, onFatto]);

  const chiama = async (fn: string, extra: object) => {
    setBusy(true);
    setMessaggio("");
    const { error } = await dbAccesso().rpc(fn, { ...args, ...extra });
    if (error) setMessaggio(error.message.includes("EMERGENCY") ? "QR di emergenza chiuso: rivolgiti al docente." : "Invio non riuscito: riprova o avvisa il docente.");
    await q.refetch();
    setBusy(false);
  };

  // Chi ha già il banco entra senza scrivere nulla.
  const provato = useRef(false);
  useEffect(() => {
    const bloccato = stato === "attesa" || stato === "da_controllare" || stato === "conferma";
    if (((seated && !sos && q.data === null) || (sos && bloccato)) && !provato.current) {
      provato.current = true;
      void chiama("enter_test", { _last: "", _first: "", _emergency: sos });
    }
  });

  if (q.isPending) return <p>Preparazione…</p>;
  const errore = messaggio && <p role="alert" className="mt-4 font-semibold text-destructive">{messaggio}</p>;
  if (stato === "attesa" || stato === "da_controllare")
    return <p role="alert" className="text-center text-2xl font-bold">Rivolgiti al docente per sbloccare la tua posizione.</p>;
  if (stato === "conferma") {
    const d = q.data!;
    return (
      <div>
        <h1 className="text-2xl font-bold">Controlla i tuoi dati</h1>
        <dl className="mt-4 space-y-2">
          {[["Cognome", d.last_name], ["Nome", d.first_name], ["Codice fiscale", d.fiscal_code], ["Nato il", d.birth_date?.split("-").reverse().join("/")], ["Nato a", d.birth_place]].map(([k, v]) => (
            <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="text-lg font-semibold">{v}</dd></div>
          ))}
        </dl>
        {errore}
        <Button size="lg" className="mt-5 h-14 w-full text-lg" disabled={busy} onClick={() => void chiama("confirm_identity", { _ok: true })}>Confermo</Button>
        <Button size="lg" variant="outline" className="mt-3 h-12 w-full" disabled={busy} onClick={() => void chiama("confirm_identity", { _ok: false })}>C’è un errore</Button>
      </div>
    );
  }
  if (stato) return <p>Preparazione…</p>;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!last.trim() || !first.trim()) return setMessaggio("Scrivi cognome e nome.");
        void chiama("enter_test", { _last: last, _first: first, _emergency: sos });
      }}
    >
      <h1 className="text-2xl font-bold">Chi sei?</h1>
      <label className="mt-3 block text-sm font-medium">COGNOME
        <Input className="mt-1 h-12 text-base uppercase" maxLength={40} autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} />
      </label>
      <label className="mt-3 block text-sm font-medium">NOME
        <Input className="mt-1 h-12 text-base uppercase" maxLength={39} autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} />
      </label>
      {errore}
      <Button type="submit" size="lg" className="mt-5 h-14 w-full text-lg" disabled={busy}>Avanti</Button>
    </form>
  );
}
