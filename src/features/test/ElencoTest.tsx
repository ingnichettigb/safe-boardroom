/* File: ElencoTest.tsx | Percorso: src/features/test/ElencoTest.tsx | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: elenco unico del test e inserimento a mano del test su carta. */
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Scheda } from "./db";
import type { Voce } from "./elenco";
import { superato } from "./statistiche";
import type { Domanda, Kind } from "./tipi";

const ERRORI: Record<string, string> = {
  IDENTITY_PENDING: "Identità da controllare: sistemala prima nel riquadro in alto.",
  VERSION_CHANGED: "Le domande sono cambiate: chiudi e riapri.",
  PARTIAL_DRAW:
    "Questa versione estrae solo parte delle domande: inserimento a mano non disponibile.",
  NOT_SEATED: "Non risulta presente.",
};

type P = {
  voci: Voce<Scheda>[];
  sessionId: string;
  kind: Kind;
  domande: readonly Domanda[];
  versione: number | null;
  punteggi: boolean;
  esiti: boolean;
  riapri: (id: string, nome: string) => void;
  aggiorna: () => unknown;
};

export function ElencoTest({
  voci,
  sessionId,
  kind,
  domande,
  versione,
  punteggi,
  esiti,
  riapri,
  aggiorna,
}: P) {
  const [voce, setVoce] = useState<Voce<Scheda> | null>(null);
  const [risposte, setRisposte] = useState<number[]>([]);
  const [invio, setInvio] = useState(false);
  const vuote = risposte.filter((r) => !r).length;

  const salva = async () => {
    if (!voce?.posto) return;
    if (vuote && !window.confirm(`${vuote} domande senza risposta: valgono come errate. Confermi?`))
      return;
    setInvio(true);
    const { error } = await supabase.rpc(
      "submit_paper_manual" as never,
      {
        _session_id: sessionId,
        _participant_token: voce.posto.participant_token,
        _kind: kind,
        _version: versione,
        _answers: risposte,
        _cf: voce.cf,
      } as never,
    );
    setInvio(false);
    if (error)
      return void toast.error(
        ERRORI[(error as { message: string }).message] ??
          "Test non salvato: hai eseguito test_cartaceo.sql?",
      );
    setVoce(null);
    await aggiorna();
  };

  return (
    <>
      <ul className="max-w-2xl divide-y">
        {voci.map((v, i) => (
          <li key={v.posto?.id ?? v.scheda?.id ?? `r${i}`} className="flex items-center gap-3 py-2">
            <span className="w-8 text-right tabular-nums">{v.numero ? `${v.numero}.` : "–"}</span>
            <span className={`flex-1 ${v.stato === "assente" ? "text-muted-foreground" : ""}`}>
              {v.nome}
            </span>
            {v.scheda ? (
              <>
                {punteggi && (
                  <b>
                    {v.scheda.score} / {v.scheda.correct.length}
                  </b>
                )}
                {esiti && (
                  <span
                    className={`w-28 text-sm font-semibold ${superato(v.scheda) ? "text-success" : "text-destructive"}`}
                  >
                    {superato(v.scheda) ? "Superato" : "Non superato"}
                  </span>
                )}
                <Button size="sm" variant="ghost" onClick={() => riapri(v.scheda!.id, v.nome)}>
                  Riapri
                </Button>
              </>
            ) : v.stato === "attesa_test" ? (
              <>
                <span className="text-sm text-warning">Manca il test</span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!domande.length}
                  onClick={() => {
                    setRisposte(domande.map(() => 0));
                    setVoce(v);
                  }}
                >
                  Test su carta
                </Button>
              </>
            ) : (
              <span className="text-sm text-muted-foreground">
                {v.stato === "assente" ? "Assente" : "In attesa"}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Dialog open={!!voce} onOpenChange={(o) => !o && setVoce(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {voce?.numero}. {voce?.nome}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            Domande {versione ? `versione ${versione}` : "di serie"}: controlla che il foglio
            riporti la stessa.
          </p>
          {domande.map((d, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-8 text-right tabular-nums">{i + 1}.</span>
              {d.opzioni.map((o, k) => (
                <Button
                  key={k}
                  size="sm"
                  title={o}
                  aria-label={`Domanda ${i + 1}, risposta ${"ABCD"[k]}`}
                  aria-pressed={risposte[i] === k + 1}
                  variant={risposte[i] === k + 1 ? "default" : "outline"}
                  onClick={() =>
                    setRisposte(risposte.map((r, n) => (n === i ? (r === k + 1 ? 0 : k + 1) : r)))
                  }
                >
                  {"ABCD"[k]}
                </Button>
              ))}
              {!risposte[i] && <span className="text-sm text-muted-foreground">—</span>}
            </div>
          ))}
          <Button disabled={invio} onClick={() => void salva()}>
            Conferma e archivia test
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
