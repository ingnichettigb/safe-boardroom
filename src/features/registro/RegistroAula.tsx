/**
 * File:        RegistroAula.tsx
 * Percorso:    src/features/registro/RegistroAula.tsx
 * Ultima mod.: 29/12/2026
 * Scopo:       Vista "Mappa aula con note riservate": anteprima e stampa con o senza note personali del formatore.
 * Modifica:    29/12/2026: inoltra le righe del Registro per i numeri di posizione.
 */
import { useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Logo } from "@/components/Logo";
import { visibleSeats, type Occupant } from "@/features/presenze/aula";
import { classCourseLabel } from "@/lib/safeboard";
import { CORSI, type CorsoKind } from "./corsi";
import { stampaConNome } from "@/lib/stampa";
import { RegistroDocumento } from "./RegistroDocumento";
import { REGISTRO_PRINT_CSS, type RigaPosizione } from "./registro";

type Sessione = { code: string; title: string | null; class_name?: string | null; course_code?: string | null; created_at: string; course_kind?: string | null };

export function RegistroAula({ s, hidden, people, righe, onIndietro }: { s: Sessione; hidden: readonly string[]; people: readonly Occupant[]; righe: readonly RigaPosizione[]; onIndietro: () => void }) {
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [withNotes, setWithNotes] = useState(false);
  const print = (notes: boolean) => {
    setWithNotes(notes);
    setChoiceOpen(false);
    setTimeout(() => stampaConNome(`${s.code}_mappa-aula`), 100);
  };

  return (
    <main className="min-h-screen bg-muted/30">
      <style>{REGISTRO_PRINT_CSS}</style>
      <header className="flex flex-wrap items-center gap-4 border-b bg-background px-6 py-4 print:hidden">
        <Button variant="secondary" onClick={onIndietro}><ArrowLeft className="h-4 w-4" /> Torna alla scelta</Button>
        <Logo />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          <p className="truncate text-sm text-muted-foreground">Mappa aula{s.title ? ` · ${s.title}` : ""}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold" aria-live="polite">Presenti: {people.length} / {visibleSeats(hidden).length}</p>
          <Button onClick={() => setChoiceOpen(true)} disabled={people.length === 0}>
            <Printer className="h-4 w-4" /> Salva classe (PDF / Stampa)
          </Button>
        </div>
      </header>

      <div className="px-6 py-6 print:p-0">
        <RegistroDocumento code={s.code} title={s.title} classeCorso={classCourseLabel(s)} createdAt={s.created_at} hidden={hidden} people={people} righe={righe} withNotes={withNotes} corso={s.course_kind && s.course_kind in CORSI ? { kind: s.course_kind as CorsoKind } : undefined} />
      </div>

      <Dialog open={choiceOpen} onOpenChange={setChoiceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Stampa mappa aula (PDF)</DialogTitle>
            <DialogDescription>Vuoi includere le tue note personali riservate nel documento stampato?</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-3">
            <Button onClick={() => print(false)}>Stampa solo presenze (senza note)</Button>
            <Button variant="secondary" onClick={() => print(true)}>Stampa completa (con note riservate)</Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setChoiceOpen(false)}>Annulla</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
