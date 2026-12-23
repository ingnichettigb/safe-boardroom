/* ==========================================================================
 * Titolo:         StudenteTest.tsx
 * Revisione:      02
 * Data revisione: 23/12/2026 (aggiornamento accesso al test)
 * Percorso:       src/features/test/StudenteTest.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Telefono dell'alunno: ingresso e test.
 * Modifiche:      Ingresso senza scelta del banco, tramite ModuloIdentita.
 * ========================================================================== */
/** Telefono dell'alunno: presenza se manca il banco, poi il test. Il risultato non viene mostrato. */
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { useSessionByCode } from "@/hooks/use-session-data";
import { useAttendanceToken } from "@/features/presenze/use-presenze";
import { formatClock } from "@/lib/safeboard";
import { db } from "./db";
import { ModuloIdentita } from "./identita/ModuloIdentita";
import { TEST } from "./index";
import { ordine } from "./tipi";
import { useRestante, useStato } from "./use-test";

export function StudenteTest({ code }: { code: string }) {
  const session = useSessionByCode(code);
  const s = session.data;
  const { token, storageError } = useAttendanceToken(s?.id);
  const stato = useStato(s?.id, token);
  const st = stato.data;
  const [scelte, setScelte] = useState<Record<number, number>>({});
  const [errore, setErrore] = useState("");
  const [busy, setBusy] = useState(false);
  const [daCompletare, setDaCompletare] = useState(false);
  const restante = useRestante(st?.timer_ends_at, st?.scarto);
  const domande = st?.kind ? TEST[st.kind] : [];

  // Se il formatore passa a un altro test, si riparte da un foglio vuoto.
  useEffect(() => {
    setScelte({});
    setDaCompletare(false);
    setErrore("");
  }, [st?.kind]);

  const invia = async (scaduto = false) => {
    if (!s || !token || !st?.kind) return;
    const risposte = domande.map((_, i) => scelte[i] ?? 0);
    const mancanti = risposte.filter((r) => !r).length;
    if (mancanti && !scaduto) {
      // La prima domanda vuota nell'ordine che l'alunno vede sullo schermo.
      const sequenza = ordine(domande.length, token, st.shuffle);
      const n = sequenza.findIndex((i) => !scelte[i]);
      const primo = document.getElementById(`domanda-${sequenza[n]}`);
      primo?.scrollIntoView({ behavior: "smooth", block: "start" });
      setDaCompletare(true);
      return setErrore(
        mancanti === 1
          ? `Completa la domanda ${n + 1}.`
          : `Mancano ${mancanti} risposte: completa la domanda ${n + 1}.`,
      );
    }
    if (!scaduto && !window.confirm("Inviare il test? Non potrai più modificarlo.")) return;
    setBusy(true);
    setErrore("");
    const { error } = await db().rpc("submit_test", {
      _session_id: s.id,
      _participant_token: token,
      _kind: st.kind,
      _answers: risposte,
    });
    if (error)
      setErrore(
        error.message.includes("TIME_UP")
          ? "Tempo scaduto: avvisa il formatore."
          : "Invio non riuscito: riprova o avvisa il formatore.",
      );
    await stato.refetch();
    setBusy(false);
  };

  const [entrato, setEntrato] = useState(false);
  const entra = useCallback(() => {
    void stato.refetch().then(() => setEntrato(true));
  }, [stato.refetch]);

  // Invio automatico solo se il tempo scade mentre il test è sullo schermo.
  const prima = useRef<number | null>(null);
  useEffect(() => {
    if (restante === 0 && prima.current && st?.is_open && !st.already_sent && st.seated)
      void invia(true);
    prima.current = restante;
  });

  if (session.isLoading) return <Shell>Caricamento…</Shell>;
  if (!s) return <Shell>Sessione {code} non trovata.</Shell>;
  if (storageError || (stato.isError && !st))
    return <Shell>Impossibile aprire il test. Ricarica la pagina o avvisa il formatore.</Shell>;
  if (!token || !st) return <Shell>Preparazione…</Shell>;
  if (st.already_sent)
    return (
      <Shell>
        <div role="status" className="text-center">
          <CheckCircle2 className="mx-auto h-20 w-20 text-success" />
          <h1 className="mt-4 text-3xl font-bold">Test arrivato correttamente!</h1>
          <p className="mt-3 text-lg">Le tue risposte sono registrate. Puoi chiudere la pagina.</p>
        </div>
      </Shell>
    );
  if (!st.is_open || !domande.length)
    return <Shell>Il test non è aperto. Resta su questa pagina.</Shell>;
  if (!entrato || !st.seated)
    return (
      <Shell>
        <ModuloIdentita sessionId={s.id} token={token} seated={st.seated} onFatto={entra} />
      </Shell>
    );

  return (
    <Shell>
      {restante !== null && (
        <p className="sticky top-0 z-10 bg-background py-2 text-center font-display text-3xl font-bold tabular-nums">
          {formatClock(restante)}
        </p>
      )}
      <h1 className="text-2xl font-bold">Test finale</h1>
      {daCompletare && domande.some((_, i) => !scelte[i]) && (
        <p className="mt-2 font-semibold text-destructive">Completa le domande con il bordo rosso.</p>
      )}
      {ordine(domande.length, token, st.shuffle).map((i, n) => (
        <fieldset
          key={i}
          id={`domanda-${i}`}
          className={`mt-6 scroll-mt-20 rounded-xl ${daCompletare && !scelte[i] ? "border-2 border-destructive p-2" : ""}`}
          disabled={busy || restante === 0}
        >
          <legend className="font-medium">
            {n + 1}. {domande[i]!.testo}
          </legend>
          {ordine(domande[i]!.opzioni.length, `${token}-${i}`, st.shuffle).map((o) => (
            <label
              key={o}
              className={`mt-2 flex gap-3 rounded-xl border-2 p-3 text-sm ${scelte[i] === o + 1 ? "border-primary bg-primary/10" : "border-border"}`}
            >
              <input
                type="radio"
                name={`d${i}`}
                checked={scelte[i] === o + 1}
                onChange={() => {
                  setScelte((x) => ({ ...x, [i]: o + 1 }));
                  setErrore("");
                }}
              />
              {domande[i]!.opzioni[o]}
            </label>
          ))}
        </fieldset>
      ))}
      {errore && (
        <p role="alert" className="mt-4 font-semibold text-destructive">
          {errore}
        </p>
      )}
      <Button size="lg" className="mt-6 h-14 w-full text-lg" disabled={busy} onClick={() => void invia(restante === 0)}>
        Invia
      </Button>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md">
        <Logo />
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}
