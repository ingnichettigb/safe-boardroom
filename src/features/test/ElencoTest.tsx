/* File: ElencoTest.tsx | Percorso: src/features/test/ElencoTest.tsx | Ultima modifica: 28/12/2026 (rev. 02: QR, foto e verifica)
 * Progetto: SafeBoard | Scopo: elenco unico del test e inserimento del test su carta. */
import { useState } from "react";
import { QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { annulla, nuovoCarico, superati, useCarichi, type Carico } from "./carta";
import type { Scheda } from "./db";
import { Foto } from "./Foto";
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
  const carichi = useCarichi(sessionId);
  const tutti = carichi.data ?? [];
  const [qr, setQr] = useState<Carico | null>(null);
  const [archivio, setArchivio] = useState<Carico | null>(null);
  const delKind = (token: string | undefined) =>
    tutti.filter((c) => c.participant_token === token && c.kind === kind);
  const pronto = (token: string | undefined) => delKind(token).find((c) => c.status === "pronto");
  const foto = pronto(voce?.posto?.participant_token);
  const qrArrivato = !!qr && tutti.some((c) => c.id === qr.id && c.status === "pronto");

  const apri = (v: Voce<Scheda>) => {
    setQr(null);
    setRisposte(domande.map(() => 0));
    setVoce(v);
  };
  const apriQr = async (v: Voce<Scheda>) => {
    try {
      setQr(await nuovoCarico(tutti, sessionId, v.posto!.participant_token, v.nome, kind));
      await carichi.refetch();
    } catch {
      toast.error("QR non creato: hai eseguito test_cartaceo_foto.sql?");
    }
  };
  const elimina = async (c: Carico) => {
    try {
      await annulla(c);
      setVoce(null);
      setQr(null);
      await carichi.refetch();
    } catch {
      toast.error("Foto non eliminate: riprova.");
    }
  };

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
    // Nuovo test confermato: si eliminano le foto di quello precedente.
    if (foto)
      await Promise.all(
        superati(tutti, foto).map((c) =>
          annulla(c).catch(() => toast.error("Foto precedenti non eliminate.")),
        ),
      );
    await aggiorna();
    await carichi.refetch();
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
                {tutti.some((c) => c.response_id === v.scheda!.id && c.pages_paths.length) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setArchivio(tutti.find((c) => c.response_id === v.scheda!.id) ?? null)
                    }
                  >
                    Foto
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => riapri(v.scheda!.id, v.nome)}>
                  Riapri
                </Button>
              </>
            ) : v.stato === "attesa_test" ? (
              <>
                <span className="text-sm text-warning">Manca il test</span>
                {pronto(v.posto?.participant_token) ? (
                  <Button size="sm" disabled={!domande.length} onClick={() => apri(v)}>
                    Controlla foto
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={`QR per il test su carta di ${v.nome}`}
                    title="QR per fotografare il test su carta"
                    onClick={() => void apriQr(v)}
                  >
                    <QrCode className="h-4 w-4" />
                  </Button>
                )}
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
        <DialogContent className={`max-h-[90vh] overflow-y-auto ${foto ? "max-w-5xl" : ""}`}>
          <DialogHeader>
            <DialogTitle>
              {voce?.numero}. {voce?.nome}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            Domande {versione ? `versione ${versione}` : "di serie"}: controlla che il foglio
            riporti la stessa.
          </p>
          <div className={foto ? "grid items-start gap-4 md:grid-cols-2" : ""}>
            {foto && <Foto paths={foto.pages_paths} />}
            <div className="max-h-[65vh] space-y-2 overflow-y-auto">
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
                        setRisposte(
                          risposte.map((r, n) => (n === i ? (r === k + 1 ? 0 : k + 1) : r)),
                        )
                      }
                    >
                      {"ABCD"[k]}
                    </Button>
                  ))}
                  {!risposte[i] && <span className="text-sm text-muted-foreground">—</span>}
                </div>
              ))}
            </div>
          </div>
          <p className="text-sm">
            Compilate {risposte.length - vuote} su {risposte.length}
          </p>
          <Button disabled={invio} onClick={() => void salva()}>
            Conferma e archivia test
          </Button>
          {foto && (
            <Button variant="ghost" onClick={() => void elimina(foto)}>
              Elimina foto e annulla
            </Button>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!qr} onOpenChange={(o) => !o && setQr(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {voci.find((v) => v.posto?.participant_token === qr?.participant_token)?.numero}.{" "}
              {qr?.student_name}
            </DialogTitle>
          </DialogHeader>
          {qr &&
            (qrArrivato ? (
              <p className="font-semibold text-success">
                Foto arrivate: chiudi e premi «Controlla foto».
              </p>
            ) : (
              <>
                <div className="mx-auto w-fit rounded-xl bg-paper p-4">
                  <QRCodeSVG
                    value={`${window.location.origin}/test-carta/${qr.token}`}
                    size={240}
                  />
                </div>
                <p className="text-center text-sm">
                  Inquadralo col tuo telefono. Valido fino alle{" "}
                  {new Date(qr.expires_at).toLocaleTimeString("it-IT", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  .
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    const v = voci.find((x) => x.posto?.participant_token === qr.participant_token);
                    if (v) apri(v);
                  }}
                >
                  Inserisci a mano
                </Button>
                <Button variant="ghost" onClick={() => void elimina(qr)}>
                  Annulla QR
                </Button>
              </>
            ))}
        </DialogContent>
      </Dialog>
      <Dialog open={!!archivio} onOpenChange={(o) => !o && setArchivio(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{archivio?.student_name}</DialogTitle>
          </DialogHeader>
          {archivio && <Foto paths={archivio.pages_paths} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
