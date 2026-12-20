/**
 * File:        RegiaPresenze.tsx
 * Percorso:    src/features/presenze/RegiaPresenze.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Regia del modulo Presenze: preparazione aula, mappa live, note e spostamenti.
 * Modifica:    aggiunti pulsante "Salva classe (PDF / Stampa)", dialog di scelta note
 *              e sezione print:block (mappa + elenco alfabetico + firma) per il PDF.
 */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, EyeOff, Move, NotebookPen, Printer, QrCode, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/Logo";
import { AulaMap } from "./AulaMap";
import {
  arrivalLabel,
  canMoveSeat,
  NOTE_MAX,
  QUICK_NOTES,
  seatLabel,
  sessionDateLabel,
  sortOccupantsByName,
  toggleHidden,
  visibleSeats,
  type Occupant,
} from "./aula";
import { useOccupants, useRoom, type Room } from "./use-presenze";

export function RegiaPresenze({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const session = useSessionByCode(code);
  const s = session.data;
  const owner = !!user && s?.owner_id === user.id;
  const room = useRoom(owner ? s?.id : undefined);
  const occupants = useOccupants(owner ? s?.id : undefined);
  const [prepChoice, setPrepChoice] = useState<boolean | null>(null);
  const [open, setOpen] = useState<Occupant | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [printChoiceOpen, setPrintChoiceOpen] = useState(false);
  const [printWithNotes, setPrintWithNotes] = useState(false);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!user || !s || s.owner_id !== user.id)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Sessione non disponibile o accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );
  if (room.isPending || occupants.isPending) return <div className="min-h-screen bg-background" />;

  const current: Room = room.data ?? { hidden_seats: [], published: false };
  const hidden = current.hidden_seats;
  const people = occupants.data ?? [];
  const bySeat = new Map(people.map((o) => [o.seat_id, o]));
  const taken = people.map((o) => o.seat_id);
  // A room nobody has published yet opens in preparation; afterwards the live map comes first.
  const prep = prepChoice ?? !current.published;
  const movingPerson = moving ? bySeat.get(moving) : undefined;

  const refresh = () => { qc.invalidateQueries({ queryKey: ["presenze-room", s.id] }); qc.invalidateQueries({ queryKey: ["presenze-occupants", s.id] }); };
  const saveRoom = async (next: Room) => {
    qc.setQueryData(["presenze-room", s.id], next);
    const { error } = await supabase.from("attendance_rooms").upsert({ session_id: s.id, hidden_seats: next.hidden_seats, published: next.published, updated_at: new Date().toISOString() });
    if (error) toast.error("Aula non salvata");
    refresh();
  };
  const toggleSeat = (seat: string) => {
    const next = toggleHidden(hidden, seat, taken);
    if (!next) { toast.error("Questo banco è occupato: sposta o libera l'alunno prima di nasconderlo."); return; }
    void saveRoom({ ...current, hidden_seats: next });
  };
  const openQr = () => {
    const w = window.open(`/aula-qr/${s.code}`, `safeboard-presenze-qr-${s.code}`);
    if (!w) toast.error("Il browser ha bloccato la scheda: consenti i popup per questo sito."); else w.focus();
  };
  const publish = () => { openQr(); setPrepChoice(false); if (!current.published) void saveRoom({ ...current, published: true }); };
  const move = async (from: string, to: string) => {
    setMoving(null); setDragOver(null);
    if (!canMoveSeat(from, to, hidden, taken)) return;
    const { error } = await supabase.rpc("move_attendance_seat", { _session_id: s.id, _from: from, _to: to });
    if (error) toast.error("Spostamento non riuscito"); else toast.success(bySeat.has(to) ? "Banchi scambiati" : "Alunno spostato");
    refresh();
  };
  const backToRegia = (e: React.MouseEvent) => {
    // Opened from Regia in its own tab: closing it lands back on the Regia tab, still running.
    if (window.opener && !window.opener.closed) { e.preventDefault(); window.close(); }
  };

  const handlePrint = (withNotes: boolean) => {
    setPrintWithNotes(withNotes);
    setPrintChoiceOpen(false);
    setTimeout(() => window.print(), 100);
  };

  return (
    <>
      {/* 1. Vista interattiva a schermo (nascosta in stampa) */}
      <main className="min-h-screen bg-background print:hidden">
        <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
          <Button variant="secondary" asChild>
            <Link to="/regia/$code" params={{ code: s.code }} onClick={backToRegia}><ArrowLeft className="h-4 w-4" /> Torna alla Regia</Link>
          </Button>
          <Logo />
          <div className="min-w-0">
            <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
            <p className="truncate text-sm text-muted-foreground">Presenze{s.title ? ` · ${s.title}` : ""}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <p className="text-sm font-semibold" aria-live="polite">Presenti: {people.length} / {visibleSeats(hidden).length}</p>
            <Button variant="secondary" onClick={() => setPrintChoiceOpen(true)} disabled={people.length === 0}>
              <Printer className="h-4 w-4" /> Salva classe (PDF / Stampa)
            </Button>
            <Button variant={prep ? "default" : "outline"} aria-pressed={prep} onClick={() => { setPrepChoice(!prep); setMoving(null); }}>
              <Eye className="h-4 w-4" /> Preparazione Aula
            </Button>
            <Button onClick={publish}><QrCode className="h-4 w-4" /> {current.published ? "Apri QR Code presenze" : "Pubblica"}</Button>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={current.published} onCheckedChange={(v) => void saveRoom({ ...current, published: v })} aria-label="Presenze aperte agli alunni" /> Presenze aperte agli alunni
            </label>
          </div>
        </header>

        <section className="mx-auto max-w-6xl px-6 py-6">
          <p className="mb-6 text-sm text-muted-foreground">
            {prep
              ? <>Tocca l'<b className="text-foreground">occhio</b> per nascondere i banchi che in aula non ci sono: gli alunni vedranno solo quelli rimasti. Poi premi <b className="text-foreground">Pubblica</b>.</>
              : movingPerson
                ? <span className="font-semibold text-primary">Scegli il banco dove spostare {movingPerson.student_name}. <button type="button" className="underline" onClick={() => setMoving(null)}>Annulla</button></span>
                : <>Clicca un alunno per scrivere una <b className="text-foreground">nota</b>; <b className="text-foreground">trascinalo</b> su un altro banco per spostarlo (su un banco occupato i due si scambiano). Nomi e note li vedi solo tu.</>}
          </p>
          <AulaMap renderSeat={(seat) => {
            const person = bySeat.get(seat);
            const isHidden = hidden.includes(seat);
            if (prep)
              return (
                <button type="button" aria-pressed={!isHidden} aria-label={`${isHidden ? "Mostra" : "Nascondi"} banco ${seatLabel(seat)}`} onClick={() => toggleSeat(seat)}
                  className={`flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-md border-2 p-1 text-xs ${isHidden ? "border-dashed border-border text-muted-foreground opacity-50" : "border-foreground/60 bg-card"}`}>
                  {isHidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  {person && <span className="line-clamp-2 break-words font-semibold">{person.student_name}</span>}
                </button>
              );
            if (isHidden) return <div className="min-h-20" />;
            const target = !!moving && canMoveSeat(moving, seat, hidden, taken);
            const dropProps = {
              onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDragOver(seat); },
              onDragLeave: () => setDragOver((d) => (d === seat ? null : d)),
              onDrop: (e: React.DragEvent) => { e.preventDefault(); const from = e.dataTransfer.getData("text/plain"); if (from) void move(from, seat); },
            };
            const ring = dragOver === seat || target ? "ring-3 ring-primary" : "";
            if (!person)
              return (
                <div {...dropProps} className={`grid min-h-20 w-full place-items-stretch rounded-md border-2 border-dashed border-border ${ring}`}>
                  {target && <button type="button" aria-label={`Sposta qui: ${seatLabel(seat)}`} onClick={() => moving && void move(moving, seat)} className="rounded-md text-xs font-semibold text-primary">Sposta qui</button>}
                </div>
              );
            const act = () => { if (moving) { if (target) void move(moving, seat); else setMoving(null); } else setOpen(person); };
            return (
              <div role="button" tabIndex={0} draggable aria-label={`${person.student_name}, ${seatLabel(seat)}, arrivo ${arrivalLabel(person.created_at)}${person.note ? `, nota: ${person.note}` : ""}`}
                onDragStart={(e) => { e.dataTransfer.setData("text/plain", seat); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragOver(null)}
                onClick={act} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } }} {...dropProps}
                className={`flex min-h-20 w-full cursor-grab flex-col rounded-md border-2 border-success bg-card p-1.5 text-left active:cursor-grabbing ${moving === seat ? "opacity-50" : ""} ${ring}`}>
                <span className="line-clamp-2 break-words text-xs font-semibold leading-tight sm:text-sm">{person.student_name}</span>
                <span className="mt-0.5 text-[11px] leading-tight tabular-nums text-muted-foreground">{arrivalLabel(person.created_at, true)}</span>
                {person.note && <span className="mt-1 line-clamp-3 break-words text-[11px] leading-tight text-warning">{person.note}</span>}
              </div>
            );
          }} />
        </section>

        {open && <SeatDialog key={open.id} person={open} onClose={() => setOpen(null)} onChanged={refresh} onMove={() => { setMoving(open.seat_id); setOpen(null); }} />}

        {/* Dialog per scegliere se includere le note personali */}
        <Dialog open={printChoiceOpen} onOpenChange={setPrintChoiceOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Stampa Presenze Aula (PDF)</DialogTitle>
              <DialogDescription>
                Vuoi includere le tue note personali riservate nel documento stampato?
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3 py-3">
              <Button onClick={() => handlePrint(false)}>
                Stampa solo presenze (senza note)
              </Button>
              <Button variant="secondary" onClick={() => handlePrint(true)}>
                Stampa completa (con note riservate)
              </Button>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setPrintChoiceOpen(false)}>Annulla</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>

      {/* 2. Sezione stampata / PDF (appare solo durante window.print) */}
      <section className="hidden bg-white p-6 text-black print:block">
        <header className="mb-6 flex items-start justify-between border-b-2 border-black pb-4">
          <div>
            <p className="font-display text-3xl font-bold tracking-[0.2em]">{s.code}</p>
            <h1 className="mt-1 text-2xl font-bold">{s.title ?? "Sessione di formazione"}</h1>
            <p className="mt-1 text-sm text-gray-700">
              Data: {sessionDateLabel(s.created_at)} · Presenti: {people.length} su {visibleSeats(hidden).length} banchi attivi
            </p>
          </div>
          <div className="text-right">
            <Logo />
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-600">Registro Presenze Aula</p>
          </div>
        </header>

        {/* Mappa visiva aula */}
        <div className="mb-6">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-800">Disposizione Banchi in Aula</h2>
          <AulaMap
            renderSeat={(seat) => {
              const isHidden = hidden.includes(seat);
              if (isHidden) return <div className="min-h-16 border border-dashed border-gray-300 opacity-20" />;
              const person = bySeat.get(seat);
              return (
                <div className="flex min-h-16 flex-col justify-between rounded border border-gray-400 bg-white p-1 text-[11px] leading-tight">
                  <span className="text-[9px] text-gray-500">{seatLabel(seat)}</span>
                  {person ? (
                    <>
                      <span className="font-bold text-black">{person.student_name}</span>
                      <span className="text-[9px] text-gray-600">{arrivalLabel(person.created_at, true)}</span>
                      {printWithNotes && person.note && (
                        <span className="mt-0.5 text-[9px] italic text-gray-700">Nota: {person.note}</span>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] italic text-gray-400">Libero</span>
                  )}
                </div>
              );
            }}
          />
        </div>

        {/* Tabella alfabetica riassuntiva */}
        <div className="mb-6 break-inside-avoid">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-800">Elenco Alfabetico Studenti</h2>
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-gray-400 font-semibold">
                <th className="py-1">#</th>
                <th className="py-1">Cognome e Nome</th>
                <th className="py-1">Postazione</th>
                <th className="py-1">Registrato alle</th>
                {printWithNotes && <th className="py-1">Note riservate</th>}
              </tr>
            </thead>
            <tbody>
              {sortOccupantsByName(people).map((p, idx) => (
                <tr key={p.id} className="border-b border-gray-200">
                  <td className="py-1 text-gray-500">{idx + 1}</td>
                  <td className="py-1 font-semibold">{p.student_name}</td>
                  <td className="py-1">{seatLabel(p.seat_id)}</td>
                  <td className="py-1">{arrivalLabel(p.created_at, false)}</td>
                  {printWithNotes && <td className="py-1 italic">{p.note || "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Firma formatore e data di stampa */}
        <footer className="mt-8 flex items-end justify-between border-t border-gray-300 pt-4 text-xs">
          <span className="text-gray-600">Documento generato il {new Date().toLocaleString("it-IT")}</span>
          <div className="text-right font-medium">
            Firma del Docente / Formatore: _________________________________
          </div>
        </footer>
      </section>
    </>
  );
}

function SeatDialog({ person, onClose, onChanged, onMove }: { person: Occupant; onClose: () => void; onChanged: () => void; onMove: () => void }) {
  const [note, setNote] = useState(person.note);
  const [confirmFree, setConfirmFree] = useState(false);
  const save = async () => {
    const { error } = await supabase.from("attendance_seats").update({ note: note.trim() }).eq("id", person.id);
    if (error) toast.error("Nota non salvata"); else toast.success("Nota salvata");
    onChanged(); onClose();
  };
  const free = async () => {
    const { error } = await supabase.from("attendance_seats").delete().eq("id", person.id);
    if (error) toast.error("Banco non liberato"); else toast.success("Banco liberato");
    onChanged(); onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{person.student_name}</DialogTitle>
          <DialogDescription>{seatLabel(person.seat_id)} · arrivo {arrivalLabel(person.created_at)} · la nota la vedi solo tu</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_NOTES.map((q) => (
              <Button key={q} type="button" size="sm" variant="secondary" onClick={() => setNote((n) => (n.trim() ? `${n.trim()}, ${q}` : q).slice(0, NOTE_MAX))}>{q}</Button>
            ))}
          </div>
          <Textarea aria-label="Nota sull'alunno" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Scrivi una nota…" />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onMove}><Move className="h-4 w-4" /> Sposta</Button>
            {confirmFree
              ? <Button type="button" variant="destructive" onClick={free}><Trash2 className="h-4 w-4" /> Conferma: libera</Button>
              : <Button type="button" variant="outline" onClick={() => setConfirmFree(true)}><Trash2 className="h-4 w-4" /> Libera banco</Button>}
          </div>
          <Button type="button" onClick={save}><NotebookPen className="h-4 w-4" /> Salva nota</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
