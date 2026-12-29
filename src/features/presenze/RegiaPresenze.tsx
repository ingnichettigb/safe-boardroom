/* ==========================================================================
 * Titolo:         RegiaPresenze.tsx
 * Revisione:      05
 * Data revisione: 29/12/2026
 * Percorso:       src/features/presenze/RegiaPresenze.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Scelta degli omonimi e correzioni del nome in Regia.
 *                 03: Chiamata classica; note con ora; aggiornato l'avviso su test e gradimento.
 *                 04: note di comportamento al banco o alla persona, separate dalla nota per il registro.
 *                 05: «Previsto» in viola; chiarito quali alunni si possono trascinare.
 * ========================================================================== */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ClipboardList, Eye, EyeOff, Move, NotebookPen, QrCode, Trash2, TriangleAlert, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { apriSuSecondoSchermo } from "@/lib/secondo-schermo";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/Logo";
import { classCourseLabel } from "@/lib/safeboard";
import { Partecipanti } from "@/features/partecipanti/dialogo/Partecipanti";
import { useNoteBanchi } from "@/features/note/useNoteBanchi";
import { AulaMap } from "./AulaMap";
import { AppelloClassico } from "./appello/AppelloClassico";
import { posaSulBanco } from "./appello/azioni";
import { notaConOra } from "./appello/elenco";
import { BancoPrevisto } from "./predisposizione/BancoPrevisto";
import { EmailAssenti } from "./predisposizione/EmailAssenti";
import { dataAssenze } from "./predisposizione/recupero/recupero";
import { salvaAssenza } from "./predisposizione/assenze";
import { bancoPerSpostamento } from "./predisposizione/calcolo";
import { usePredisposizione } from "./predisposizione/use-predisposizione";
import { BarraStato } from "./stato/BarraStato";
import { Richieste } from "./stato/Richieste";
import { Triangoli } from "./stato/Triangoli";
import { impostaStato, impostaTutti } from "./stato/azioni";
import { IdentitaRegia } from "./identita/IdentitaRegia";
import { DaControllare } from "@/features/test/identita/DaControllare";
import {
  arrivalLabel,
  canMoveSeat,
  cleanStudentName,
  isPresente,
  isUnlisted,
  NAME_MAX,
  NOTE_MAX,
  seatLabel,
  toggleHidden,
  trainerAddErrorMessage,
  UNLISTED_LABEL,
  visibleSeats,
  type Occupant,
} from "./aula";
import { useClassRoster, useOccupants, useRoom, type Room } from "./use-presenze";

export function RegiaPresenze({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const session = useSessionByCode(code);
  const s = session.data;
  const owner = !!user && s?.owner_id === user.id;
  const room = useRoom(owner ? s?.id : undefined);
  const occupants = useOccupants(owner ? s?.id : undefined);
  const roster = useClassRoster(owner ? s : undefined);
  const [prepChoice, setPrepChoice] = useState<boolean | null>(null);
  const [open, setOpen] = useState<Occupant | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [appello, setAppello] = useState(false);
  const piano = usePredisposizione(owner ? s?.id : undefined, occupants.data, room.data?.hidden_seats);

  const note = useNoteBanchi(owner ? s?.id : undefined, occupants.data ?? [], room.data?.hidden_seats ?? []);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!user || !s || s.owner_id !== user.id)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Sessione non disponibile o accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );
  if (room.isPending || occupants.isPending || piano.caricamento) return <div className="min-h-screen bg-background" />;

  const current: Room = room.data ?? { hidden_seats: [], published: false };
  const hidden = current.hidden_seats;
  const people = occupants.data ?? [];
  const bySeat = new Map(people.map((o) => [o.seat_id, o]));
  const taken = people.map((o) => o.seat_id);
  // Fine lezione: presenze chiuse dopo che qualcuno si è registrato.
  // Senza telefoni (nessuna registrazione da QR) chi non è segnato resta in attesa.
  const chiuso = !current.published && people.some((o) => o.origin === "qr");
  const presenti = people.filter(isPresente).length;
  const unlisted = new Set(people.filter((o) => isUnlisted(o.student_name, roster.data)).map((o) => o.id));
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
  const toggleSeat = async (seat: string) => {
    const person = bySeat.get(seat);
    if (person && !hidden.includes(seat)) {
      // Banco occupato: l'alunno si sposta (stessa riga, resta collegato al suo telefono), poi il banco si spegne.
      const to = bancoPerSpostamento(seat, hidden, taken, new Set(piano.previsti.keys()));
      if (!to) { toast.error("Aula piena: non ci sono banchi dove spostare l'alunno."); return; }
      const { error } = await supabase.rpc("move_attendance_seat", { _session_id: s.id, _from: seat, _to: to });
      if (error) { toast.error("Spostamento non riuscito: il banco resta acceso."); refresh(); return; }
      toast.success(`${person.student_name} spostato in ${seatLabel(to)}`);
      await saveRoom({ ...current, hidden_seats: [...hidden, seat] });
      return;
    }
    const next = toggleHidden(hidden, seat, taken);
    if (!next) { toast.error("Questo banco è occupato: sposta o libera l'alunno prima di nasconderlo."); return; }
    void saveRoom({ ...current, hidden_seats: next });
  };
  const openQr = () => {
    const w = apriSuSecondoSchermo(`/aula-qr/${s.code}`, `safeboard-presenze-qr-${s.code}`);
    if (!w) toast.error("Il browser ha bloccato la finestra: consenti i popup per questo sito.");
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

  return (
    <main className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
        <Button variant="secondary" asChild>
          <Link to="/regia/$code" params={{ code: s.code }} onClick={backToRegia}><ArrowLeft className="h-4 w-4" /> Torna alla Regia</Link>
        </Button>
        <Logo />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          <p className="truncate text-sm text-muted-foreground">Presenze{classCourseLabel(s) ? ` · ${classCourseLabel(s)}` : ""}{s.title ? ` · ${s.title}` : ""}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <p className="flex flex-wrap gap-x-4 text-sm font-semibold" aria-live="polite">
            {piano.contatori.iscritti
              ? <><span>Iscritti: {piano.contatori.iscritti}</span><span>Presenti: {piano.contatori.presenti}</span><span>Assenti: {piano.contatori.assenti}</span><span>Aggiunti: {piano.contatori.aggiunti}</span></>
              : <span>Presenti: {presenti} / {visibleSeats(hidden).length}</span>}
          </p>
          {unlisted.size > 0 && <p className="flex items-center gap-1 rounded-md border border-warning px-2 py-1 text-sm font-semibold text-warning"><TriangleAlert className="h-4 w-4" aria-hidden="true" /> {UNLISTED_LABEL}: {unlisted.size}</p>}
          {piano.contatori.iscritti > 0 && <EmailAssenti sessione={s} assenti={piano.mancanti} data={dataAssenze(s.held_date, people.map((o) => o.created_at))} />}
          <Partecipanti sessionId={s.id} anno={s.school_year} />
          <Button variant={prep && !appello ? "default" : "outline"} aria-pressed={prep && !appello} onClick={() => { setPrepChoice(appello || !prep); setAppello(false); setMoving(null); }}>
            <Eye className="h-4 w-4" /> Preparazione Aula
          </Button>
          <Button variant={appello ? "default" : "outline"} aria-pressed={appello} disabled={!piano.iscritti.length}
            title={piano.iscritti.length ? "Appello senza telefoni" : "Carica prima i Partecipanti"}
            onClick={() => { setAppello(!appello); setPrepChoice(false); setMoving(null); }}>
            <ClipboardList className="h-4 w-4" /> Chiamata classica
          </Button>
          <Button onClick={() => { setAppello(false); publish(); }}><QrCode className="h-4 w-4" /> {current.published ? "Apri QR Code presenze" : "Pubblica"}</Button>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={current.published} onCheckedChange={(v) => void saveRoom({ ...current, published: v })} aria-label="Presenze aperte agli alunni" /> Presenze aperte agli alunni
          </label>
        </div>
      </header>

      <section className={`mx-auto px-6 py-6 ${appello ? "max-w-[96rem]" : "max-w-6xl"}`}>
        <div className="mb-4"><DaControllare sessionId={s.id} /></div>
        <Richieste sessionId={s.id} persone={people} />
        <IdentitaRegia sessionId={s.id} anno={s.school_year ?? null} classe={s.class_name ?? null} persone={people} />
        {appello ? (
          <AppelloClassico
            iscritti={piano.iscritti} occupanti={people} nascosti={hidden} aperte={current.published}
            onAperte={(v) => void saveRoom({ ...current, published: v })}
            onPosa={async (banco, persona, come) => {
              await posaSulBanco(s.id, banco, persona, come);
              await qc.invalidateQueries({ queryKey: ["partecipanti", s.id] });
              await qc.invalidateQueries({ queryKey: ["presenze-occupants", s.id] });
            }}
            onSposta={move}
            onStato={(o, come) => void impostaStato([o], come).then(refresh)}
            onAssenza={async (persona, assente) => { await salvaAssenza(s.id, persona.fiscal_code, assente); await qc.invalidateQueries({ queryKey: ["partecipanti", s.id] }); }}
            onApri={setOpen} onAggiungi={setAdding}
            onRiattiva={(banco) => void toggleSeat(banco)}
            onChiudi={() => setAppello(false)}
            conNota={note.conNota}
          />
        ) : (<>
        {!prep && <BarraStato onScelta={async (st) => { await impostaTutti(s.id, st, people, piano.previsti, piano.senzaBanco); await qc.invalidateQueries({ queryKey: ["partecipanti", s.id] }); refresh(); }} />}
        <p className="mb-6 text-sm text-muted-foreground">
          {prep
            ? <>Tocca l'<b className="text-foreground">occhio</b> per nascondere i banchi che in aula non ci sono: gli alunni vedranno solo quelli rimasti. Poi premi <b className="text-foreground">Pubblica</b>.</>
            : movingPerson
              ? <span className="font-semibold text-primary">Scegli il banco dove spostare {movingPerson.student_name}. <button type="button" className="underline" onClick={() => setMoving(null)}>Annulla</button></span>
              : <>Clicca un <b className="text-foreground">banco vuoto</b> per aggiungere un alunno, oppure clicca un alunno per aprire la sua scheda. Puoi <b className="text-foreground">trascinare</b> solo gli alunni già registrati (presenti, assenti o in attesa), non quelli <b className="text-foreground">previsti</b> (viola con la scritta "Previsto"): per spostarne uno, segnalo prima presente con il triangolo verde. Nomi e note li vedi solo tu.</>}
        </p>
        {piano.errore && <p role="alert" className="mb-4 text-sm font-semibold text-warning">Elenco dei partecipanti non caricato: la mappa mostra solo i presenti.</p>}
        {piano.doppioni.size > 0 && <p role="alert" className="mb-4 text-sm font-semibold text-warning">Lo stesso iscritto risulta registrato due volte. Libera il banco aggiunto a mano (di solito quello con l'arrivo precedente) e tieni quello fatto col telefono.</p>}
        <AulaMap renderSeat={(seat) => {
          const contenuto = () => {
          const person = bySeat.get(seat);
          const isHidden = hidden.includes(seat);
          const previsto = piano.previsti.get(seat);
          if (prep)
            return (
              <button type="button" aria-pressed={!isHidden} aria-label={`${isHidden ? "Mostra" : "Nascondi"} banco ${seatLabel(seat)}`} onClick={() => void toggleSeat(seat)}
                className={`flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-md border-2 p-1 text-xs ${isHidden ? "border-dashed border-border text-muted-foreground opacity-50" : "border-foreground/60 bg-card"}`}>
                {isHidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                {person && <span className="line-clamp-2 break-words font-semibold">{person.student_name}</span>}
                {previsto && <span className="line-clamp-2 break-words rounded bg-violet-200 px-1 font-semibold uppercase text-violet-950">{previsto.last_name} {previsto.first_name}</span>}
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
          if (!person && previsto)
            return <BancoPrevisto key={previsto.fiscal_code} persona={previsto} banco={seat} sessionId={s.id} dropProps={dropProps} ring={ring}
              onSposta={target ? () => moving && void move(moving, seat) : undefined} onAltro={() => setAdding(seat)} onChanged={refresh} chiuso={chiuso} />;
          if (!person)
            return (
              <div {...dropProps} className={`grid min-h-20 w-full place-items-stretch rounded-md border-2 border-dashed border-border ${ring}`}>
                {target
                  ? <button type="button" aria-label={`Sposta qui: ${seatLabel(seat)}`} onClick={() => moving && void move(moving, seat)} className="rounded-md text-xs font-semibold text-primary">Sposta qui</button>
                  : <button type="button" aria-label={`Aggiungi alunno: ${seatLabel(seat)}`} onClick={() => setAdding(seat)} className="grid place-items-center rounded-md text-muted-foreground hover:bg-card/60"><UserPlus className="h-5 w-5" aria-hidden="true" /></button>}
              </div>
            );
          const out = unlisted.has(person.id);
          const tag = piano.doppioni.has(person.id) ? "Doppione" : piano.aggiunti.has(person.id) ? "Recupero / Aggiunto" : "";
          const act = () => { if (moving) { if (target) void move(moving, seat); else setMoving(null); } else setOpen(person); };
          const stato = person.state ?? "presente";
          const assente = stato === "assente" || (stato === "attesa" && chiuso);
          const colore = stato === "presente" ? `${out ? "border-warning" : "border-success"} bg-success text-success-foreground` : assente ? "border-red-600 bg-red-200 text-red-950" : "border-sky-500 bg-sky-200 text-sky-950";
          const segna = (st: "presente" | "assente") => void impostaStato([person], st).then(refresh);
          return (
            <Triangoli nome={person.student_name} onPresente={() => segna("presente")} onAssente={() => segna("assente")}>
            <div role="button" tabIndex={0} draggable aria-label={`${person.student_name}, ${seatLabel(seat)}, arrivo ${arrivalLabel(person.created_at)}${out ? `, ${UNLISTED_LABEL.toLowerCase()}` : ""}${tag ? `, ${tag}` : ""}${person.note ? `, nota: ${person.note}` : ""}`}
              onDragStart={(e) => { e.dataTransfer.setData("text/plain", seat); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragOver(null)}
              onClick={act} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } }} {...dropProps}
              className={`flex h-full min-h-20 w-full cursor-grab flex-col rounded-md border-2 ${colore} p-1.5 pt-4 text-left active:cursor-grabbing ${moving === seat ? "opacity-50" : ""} ${ring}`}>
              <span className="line-clamp-2 break-words text-xs font-semibold leading-tight sm:text-sm">{person.student_name}</span>
              {tag && <span className="mt-0.5 text-[11px] font-bold leading-tight">{tag}</span>}
              {out && <span className="mt-0.5 flex items-center gap-1 rounded bg-card px-1 text-[11px] font-bold uppercase leading-tight text-warning"><TriangleAlert className="h-3 w-3 shrink-0" aria-hidden="true" /> {UNLISTED_LABEL}</span>}
              {person.student_class && <span className="text-[11px] font-semibold leading-tight">{person.student_class}</span>}
              <span className="mt-0.5 text-[11px] font-bold leading-tight tabular-nums">{stato === "presente" ? arrivalLabel(person.created_at, true) : assente ? "Assente" : "In attesa"}</span>
              {person.note && <span className="mt-1 line-clamp-3 break-words rounded bg-card px-1 text-[11px] leading-tight text-warning">{person.note}</span>}
            </div>
            </Triangoli>
          );
          };
          return prep ? contenuto() : note.conNota(seat, contenuto());
        }} />
        {piano.senzaBanco.length > 0 && (
          <div className="mt-6">
            <h2 className="mb-2 text-sm font-semibold">Senza banco: {piano.senzaBanco.length}</h2>
            <ul className="flex flex-wrap gap-2">
              {piano.senzaBanco.map((p) => (
                <li key={p.fiscal_code}>
                  <button type="button" title={p.absent ? "Annulla assenza" : "Segna assente"}
                    onClick={async () => { await salvaAssenza(s.id, p.fiscal_code, !p.absent); await qc.invalidateQueries({ queryKey: ["partecipanti", s.id] }); }}
                    className={`rounded-md border-2 px-2 py-1 text-xs font-semibold uppercase ${chiuso || p.absent ? "border-red-600 bg-red-200 text-red-950" : "border-dashed border-violet-500 bg-violet-200 text-violet-950"}`}>
                    {p.last_name} {p.first_name}{chiuso || p.absent ? " (assente)" : ""}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        </>)}
        {note.pannello}
      </section>

      {adding && <AddDialog key={adding} seat={adding} sessionId={s.id} classeIniziale={s.class_name ?? ""} onClose={() => setAdding(null)} onChanged={refresh} />}
      {open && <SeatDialog key={open.id} person={open} unlisted={unlisted.has(open.id)} className={s.class_name ?? ""} onClose={() => setOpen(null)} onChanged={refresh} onNota={() => { setOpen(null); note.apri(open.seat_id); }} onMove={appello ? undefined : () => { setMoving(open.seat_id); setOpen(null); }} />}
    </main>
  );
}

function SeatDialog({ person, unlisted, className, onClose, onChanged, onNota, onMove }: { person: Occupant; unlisted: boolean; className: string; onClose: () => void; onChanged: () => void; onNota: () => void; onMove: (() => void) | undefined }) {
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
          <DialogDescription>{seatLabel(person.seat_id)} · arrivo {arrivalLabel(person.created_at)} · la nota per il registro può comparire nelle stampe</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {unlisted && <p className="flex items-start gap-2 rounded-md border border-warning p-2 text-sm font-semibold text-warning"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {UNLISTED_LABEL}: questo nome non c'è nell'elenco caricato della classe {className}.</p>}
          <div className="flex flex-wrap gap-2">
            {(["Entrato", "Uscito"] as const).map((v) => (
              <Button key={v} type="button" size="sm" variant="secondary" onClick={() => setNote((n) => notaConOra(n, v, new Date()))}>{v} alle…</Button>
            ))}
            <Button type="button" size="sm" onClick={onNota}><NotebookPen className="h-4 w-4" /> Nota di comportamento</Button>
          </div>
          <Textarea aria-label="Nota per il registro" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota per il registro (entrata, uscita…)" />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {onMove && <Button type="button" variant="outline" onClick={onMove}><Move className="h-4 w-4" /> Sposta</Button>}
            {confirmFree
              ? <Button type="button" variant="destructive" onClick={free}><Trash2 className="h-4 w-4" /> Conferma: libera</Button>
              : <Button type="button" variant="outline" onClick={() => setConfirmFree(true)}><Trash2 className="h-4 w-4" /> Libera banco</Button>}
          </div>
          <Button type="button" onClick={save}><NotebookPen className="h-4 w-4" /> Salva nota registro</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Il formatore aggiunge un alunno a un banco vuoto: cognome, nome e classe. */
function AddDialog({ seat, sessionId, classeIniziale, onClose, onChanged }: { seat: string; sessionId: string; classeIniziale: string; onClose: () => void; onChanged: () => void }) {
  const [cognome, setCognome] = useState("");
  const [nome, setNome] = useState("");
  const [classe, setClasse] = useState(classeIniziale);
  const [errore, setErrore] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const full = cleanStudentName(`${cognome} ${nome}`);
    if (!cognome.trim() || !nome.trim()) { setErrore("Scrivi cognome e nome."); return; }
    if (!classe.trim()) { setErrore("Scrivi la classe."); return; }
    if (full.length > NAME_MAX) { setErrore("Cognome e nome sono troppo lunghi."); return; }
    setBusy(true);
    const { error } = await supabase.rpc("trainer_add_attendance_seat", { _session_id: sessionId, _seat_id: seat, _student_name: full, _student_class: classe.trim().toUpperCase() });
    setBusy(false);
    if (error) { setErrore(trainerAddErrorMessage(error.message)); return; }
    toast.success("Alunno aggiunto");
    onChanged(); onClose();
  };
  const invio = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void save(); } };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Aggiungi alunno</DialogTitle>
          <DialogDescription>{seatLabel(seat)} · per il test verrà riconosciuto scrivendo cognome e nome</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="add-cognome">Cognome</Label>
            <Input id="add-cognome" autoFocus maxLength={NAME_MAX} className="uppercase" autoCapitalize="characters" value={cognome} onChange={(e) => { setCognome(e.target.value.toUpperCase()); setErrore(""); }} onKeyDown={invio} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="add-nome">Nome</Label>
            <Input id="add-nome" maxLength={NAME_MAX} className="uppercase" autoCapitalize="characters" value={nome} onChange={(e) => { setNome(e.target.value.toUpperCase()); setErrore(""); }} onKeyDown={invio} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="add-classe">Classe</Label>
            <Input id="add-classe" className="max-w-40" maxLength={20} value={classe} placeholder="es. 3A LIC" onChange={(e) => { setClasse(e.target.value); setErrore(""); }} onKeyDown={invio} />
          </div>
        </div>
        {errore && <p role="alert" className="text-sm text-destructive">{errore}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Annulla</Button>
          <Button type="button" disabled={busy} onClick={save}><UserPlus className="h-4 w-4" /> Aggiungi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
