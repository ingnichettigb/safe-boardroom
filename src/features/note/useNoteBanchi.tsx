/* ==========================================================================
 * Titolo:         useNoteBanchi.tsx
 * Revisione:      01
 * Data revisione: 27/12/2026
 * Percorso:       src/features/note/useNoteBanchi.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Icona nota sul banco, finestra delle note ed elenco delle note da assegnare.
 * ========================================================================== */
import { useState, type ReactNode } from "react";
import { NotebookPen, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { NOTE_MAX, QUICK_NOTES, seatLabel, type Occupant } from "@/features/presenze/aula";
import { oraNota, stessaPersona, useNote, type Nota } from "./db";

export function useNoteBanchi(
  sessionId: string | undefined,
  persone: readonly Occupant[],
  nascosti: readonly string[],
) {
  const api = useNote(sessionId);
  const [banco, setBanco] = useState<string | null>(null);
  const [testo, setTesto] = useState("");
  const [busy, setBusy] = useState(false);
  const suBanco = (seat: string) => persone.find((o) => o.seat_id === seat);
  // Si assegna solo a chi è presente al banco, e sempre con un tocco di conferma.
  const presente = (seat: string) => {
    const o = suBanco(seat);
    return o && (o.state ?? "presente") === "presente" ? o : undefined;
  };
  const inSospeso = api.note.filter((n) => !n.person_name);
  const apri = (seat: string) => {
    setTesto("");
    setBanco(seat);
  };
  const persona = banco ? suBanco(banco) : undefined;

  const conNota = (seat: string, contenuto: ReactNode) => {
    if (nascosti.includes(seat)) return contenuto;
    const o = suBanco(seat);
    const attesa = inSospeso.filter((n) => n.seat_id === seat).length;
    const sue = o ? api.note.filter((n) => stessaPersona(n, o.student_name)).length : 0;
    return (
      <div className="relative h-full">
        {contenuto}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            apri(seat);
          }}
          title={attesa ? `Note da assegnare: ${attesa}` : "Note"}
          aria-label={`Note: ${seatLabel(seat)}`}
          className={`absolute bottom-0.5 right-0.5 z-10 flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-full border px-1 text-[11px] font-bold ${attesa ? "animate-pulse border-amber-600 bg-amber-300 text-black" : sue ? "bg-card text-warning" : "bg-card/70 text-muted-foreground"}`}
        >
          <NotebookPen className="h-3 w-3" aria-hidden="true" />
          {attesa || sue || ""}
        </button>
      </div>
    );
  };

  const riga = (n: Nota, mostraBanco = false) => {
    const chi = presente(n.seat_id);
    return (
      <li key={n.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
        <span className="min-w-0 flex-1 break-words">
          <b className="tabular-nums">{oraNota(n)}</b>
          {mostraBanco ? ` · ${seatLabel(n.seat_id)}` : ""} · {n.body}
        </span>
        {n.person_name ? (
          <Button size="sm" variant="outline" onClick={() => void api.assegna(n.id, null)}>
            Riporta sul banco
          </Button>
        ) : (
          chi && (
            <Button size="sm" onClick={() => void api.assegna(n.id, chi.student_name)}>
              Assegna a {chi.student_name}
            </Button>
          )
        )}
        <Button
          size="sm"
          variant="ghost"
          aria-label="Elimina nota"
          onClick={() => {
            if (window.confirm("Eliminare questa nota?")) void api.elimina(n.id);
          }}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </li>
    );
  };

  // Ogni tocco aggiunge la nota rapida in coda; la stessa non si ripete.
  const rapida = (q: string) =>
    setTesto((t) => (t.includes(q) ? t : t.trim() ? `${t.trim()}, ${q}` : q).slice(0, NOTE_MAX));
  const salva = async (nome: string | null) => {
    if (!banco || !testo.trim()) return;
    setBusy(true);
    if (await api.aggiungi(banco, testo.trim(), nome)) setBanco(null);
    setBusy(false);
  };

  const pannello = (
    <>
      {api.errore && (
        <p role="alert" className="mb-4 text-sm font-semibold text-warning">
          Note non disponibili: controlla di aver eseguito note_banco.sql.
        </p>
      )}
      {inSospeso.length > 0 && (
        <details className="mt-6" open>
          <summary className="mb-2 cursor-pointer text-sm font-semibold">
            Note da assegnare: {inSospeso.length}
          </summary>
          <ul className="space-y-1">{inSospeso.map((n) => riga(n, true))}</ul>
        </details>
      )}
      {banco && (
        <Dialog
          open
          onOpenChange={(v) => {
            if (!v) setBanco(null);
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{persona ? persona.student_name : "Nota sul banco"}</DialogTitle>
              <DialogDescription>{seatLabel(banco)} · le note le vedi solo tu</DialogDescription>
            </DialogHeader>
            <ul className="space-y-1">
              {inSospeso.filter((n) => n.seat_id === banco).map((n) => riga(n))}
              {persona &&
                api.note.filter((n) => stessaPersona(n, persona.student_name)).map((n) => riga(n))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {QUICK_NOTES.map((q) => (
                <Button
                  key={q}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => rapida(q)}
                >
                  {q}
                </Button>
              ))}
            </div>
            <Textarea
              aria-label="Nuova nota"
              rows={3}
              maxLength={NOTE_MAX}
              value={testo}
              onChange={(e) => setTesto(e.target.value)}
              placeholder="Scrivi una nota…"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant={persona ? "outline" : "default"}
                disabled={busy || !testo.trim()}
                onClick={() => void salva(null)}
              >
                Salva sul banco
              </Button>
              {persona && (
                <Button
                  disabled={busy || !testo.trim()}
                  onClick={() => void salva(persona.student_name)}
                >
                  Salva sulla persona
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
  return { conNota, pannello, apri };
}
