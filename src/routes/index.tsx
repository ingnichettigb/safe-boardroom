/* ==========================================================================
 * Titolo:         index.tsx
 * Revisione:      06
 * Data revisione: 28/12/2026
 * Percorso:       src/routes/index.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 *                 03: aula facoltativa per seduta nel modulo di nuova sessione.
 *                 04: pulsante «Agenda».
 *                 05: cancellando una sessione si eliminano le foto dei test.
 *                 06: colori per tipo di corso e stato della seduta.
 *                 07: archivio dei corsi; caricate tutte le sessioni, non solo 100.
 * ========================================================================== */
import { leggiSessioni } from "@/features/archivio/dati";
import { ArchiviaSvolti, PulsanteArchivia } from "@/features/archivio/Archivia";
import { CartaSessione } from "@/features/sessioni/CartaSessione";
import { cancellaFotoSessione } from "@/features/test/carta";
import { SceltaSigla } from "@/features/codici/SceltaSigla";
import { seduteDelCorso } from "@/features/registro/use-sedute";
import { DataCorsoStato } from "@/features/date-previste/svolto/DataCorsoStato";
import { DatePreviste } from "@/features/date-previste/dialogo/DatePreviste";
import { CampiDate } from "@/features/date-previste/campi/CampiDate";
import { Partecipanti } from "@/features/partecipanti/dialogo/Partecipanti";
import { leggiTutti } from "@/features/alunni/lettura/leggiTutti";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, CalendarDays, LogOut, ArrowRight, Download, Trash2, RotateCcw, FileSpreadsheet, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { CLASS_MAX, COURSE_CODE_MAX, classCourseLabel, cleanClassCourse, generateSessionCode, partitionSessions, type Post, type Session } from "@/lib/safeboard";
import { passiPrimaDiEliminare } from "@/lib/blocco-eliminazione";
import { downloadSessionJson } from "@/lib/session-json";
import { db, type Motivi } from "@/features/gradimento/db";
import { annoPredefinito, annoSessione, normalizzaAnno, prefissoAnno } from "@/features/alunni/anagrafica";
import { CORSI, orarioNonValido, type CorsoKind } from "@/features/registro/corsi";
import { etichettaCorso } from "@/features/registro/sedute";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SafeBoard — Regia del formatore" },
      { name: "description", content: "Crea una sessione, raccogli contributi anonimi via QR e proiettali dopo averli moderati." },
      { property: "og:title", content: "SafeBoard — Regia del formatore" },
      { property: "og:description", content: "Contributi anonimi moderati e proiettati in tempo reale." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background" />;
  return user ? <Sessions userId={user.id} /> : <Login />;
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) toast.error("Accesso non riuscito: controlla email e password.");
    setBusy(false);
  };
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm">
        <Logo className="text-2xl" />
        <h1 className="mt-8 text-3xl font-bold">Regia del formatore</h1>
        <p className="mt-2 text-muted-foreground">Raccogli idee anonime, moderale e proiettale in aula.</p>
        <form onSubmit={submit} className="mt-8 space-y-4 rounded-2xl border bg-card p-6">
          <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={busy}>Accedi</Button>
          <p className="text-center text-xs text-muted-foreground">Accesso riservato al formatore.</p>
        </form>
      </div>
    </main>
  );
}

function Sessions({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [classe, setClasse] = useState("");
  const [codiceCorso, setCodiceCorso] = useState("");
  const [annoScolastico, setAnnoScolastico] = useState(annoPredefinito());
  const [tipoCorso, setTipoCorso] = useState<CorsoKind | null>(null);
  const [datePreviste, setDatePreviste] = useState<string[]>([]);
  const [orariPrevisti, setOrariPrevisti] = useState<string[]>([]);
  const [aulePreviste, setAulePreviste] = useState<string[]>([]);
  const list = useQuery({
    queryKey: ["my-sessions", userId],
    queryFn: () => leggiSessioni(userId),
  });
  const create = useMutation({
    mutationFn: async () => {
      const cc = cleanClassCourse(classe, codiceCorso);
      if (!cc) throw new Error("CLASS_COURSE_REQUIRED");
      if (!tipoCorso) throw new Error("COURSE_KIND_REQUIRED");
      if (orariPrevisti.slice(0, seduteDelCorso(tipoCorso)).some(orarioNonValido)) throw new Error("TIMES_INVALID");
      const school_year = normalizzaAnno(annoScolastico);
      if (!school_year) throw new Error("SCHOOL_YEAR_INVALID");
      for (let i = 0; i < 5; i++) {
        const code = `${prefissoAnno(school_year)}${generateSessionCode()}`;
        const { error } = await supabase.from("sessions").insert({ code, owner_id: userId, title: title.trim() || null, school_year, course_kind: tipoCorso, sitting: 1, ...cc, ...(orariPrevisti.some(Boolean) ? { planned_times: Array.from({ length: seduteDelCorso(tipoCorso) }, (_, k) => orariPrevisti[k] ?? "") } : {}), ...(datePreviste.some(Boolean) ? { planned_dates: Array.from({ length: seduteDelCorso(tipoCorso) }, (_, k) => datePreviste[k] ?? "") } : {}), ...(aulePreviste.some((a) => a.trim()) ? { planned_rooms: Array.from({ length: seduteDelCorso(tipoCorso) }, (_, k) => (aulePreviste[k] ?? "").trim()) } : {}) });
        if (!error) return code;
        if (error.code !== "23505") throw error;
      }
      throw new Error("Impossibile generare un codice");
    },
    onSuccess: (code) => { setDatePreviste([]); setOrariPrevisti([]); setAulePreviste([]); void qc.invalidateQueries({ queryKey: ["course-types"] }); qc.invalidateQueries({ queryKey: ["my-sessions", userId] }); navigate({ to: "/regia/$code", params: { code } }); },
    onError: (e) => toast.error(e.message === "CLASS_COURSE_REQUIRED" ? "Scrivi la classe e il codice corso." : e.message === "COURSE_KIND_REQUIRED" ? "Scegli il tipo di corso." : e.message === "TIMES_INVALID" ? "Controlla gli orari: servono inizio e fine, al massimo 4 ore." : e.message === "SCHOOL_YEAR_INVALID" ? "Scrivi l'anno scolastico, per esempio 2026/2027." : "Non è stato possibile creare la sessione."),
  });
  const [deleting, setDeleting] = useState<Session | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  // La sessione si salva in JSON (tutti i post-it di ogni stato, firme, autori reali, presenze). Il vecchio riepilogo HTML resta in lib/session-export.ts, non collegato.
  const save = async (s: Session) => {
    setSaving(s.id);
    const [posts, signs, authors, seats, room, students, grad] = await Promise.all([
      supabase.from("posts").select("*").eq("session_id", s.id).order("created_at").order("id").limit(1000),
      supabase.from("post_signatures").select("post_id, signer_name").eq("session_id", s.id).order("post_id").limit(1000),
      supabase.from("post_authors").select("post_id, real_author_name, seat_id").eq("session_id", s.id).order("post_id").limit(1000),
      supabase.from("attendance_seats").select("seat_id, student_name, student_class, note, created_at").eq("session_id", s.id).eq("state", "presente").order("created_at").limit(1000),
      supabase.from("attendance_rooms").select("hidden_seats, published").eq("session_id", s.id).maybeSingle(),
      // Anagrafica dell'anno scolastico: nel file entrano solo i presenti abbinati (codice fiscale, nascita, sesso, classe per l'attestato).
      s.school_year
        ? leggiTutti(s.school_year).then((data) => ({ data, error: null })).catch((error: unknown) => ({ data: [], error }))
        : Promise.resolve({ data: [], error: null }),
      db().from("satisfaction_responses").select("id, answers, reasons, questions_answer").eq("session_id", s.id).limit(1000).overrideTypes<Motivi[]>(),
    ]);
    setSaving(null);
    if (posts.error || signs.error || authors.error || seats.error || room.error || students.error || grad.error) { toast.error("Salvataggio non riuscito: riprova."); return; }
    downloadSessionJson({ session: s, posts: posts.data as Post[], signatures: signs.data, authors: authors.data, seats: seats.data, room: room.data, students: students.data, satisfaction: grad.data ?? [] });
    toast.success("Sessione salvata nei download in formato JSON. Contiene nomi, codici fiscali e dati di nascita degli alunni: spostala sulla tua chiavetta e cancellala dal PC.", { duration: 10000 });
  };
  // Filtro dell'elenco: si apre sull'anno in corso. "" = tutti gli anni.
  const [filtroAnno, setFiltroAnno] = useState(annoPredefinito());
  const anni = [...new Set([annoPredefinito(), ...(list.data ?? []).map((s) => annoSessione(s.school_year, s.created_at))])].sort().reverse();
  const { active, trashed } = partitionSessions((list.data ?? []).filter((s) => !s.archived_at || s.deleted_at).filter((s) => !filtroAnno || annoSessione(s.school_year, s.created_at) === filtroAnno));
  const passi = deleting ? passiPrimaDiEliminare(deleting, list.data ?? []) : [];
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-sessions", userId] });
  // "Cancella sessione" only moves the session to the trash; "Ripristina" brings it back untouched.
  const setTrashed = useMutation({
    mutationFn: async ({ s, trash }: { s: Session; trash: boolean }) => {
      const { data, error } = await supabase.from("sessions").update({ deleted_at: trash ? new Date().toISOString() : null }).eq("id", s.id).select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("Sessione non aggiornata");
    },
    onSuccess: (_d, { s, trash }) => {
      void refresh();
      if (trash) toast.success(`Sessione ${s.code} spostata nel Cestino.`, { action: { label: "Annulla", onClick: () => setTrashed.mutate({ s, trash: false }) } });
      else toast.success(`Sessione ${s.code} ripristinata.`);
    },
    onError: () => toast.error("Operazione non riuscita: riprova."),
  });
  const remove = useMutation({
    mutationFn: async (s: Session) => {
      await cancellaFotoSessione(s.id);
      const { data, error } = await supabase.from("sessions").delete().eq("id", s.id).select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("Sessione non eliminata");
    },
    onSuccess: () => { toast.success("Sessione eliminata definitivamente."); setDeleting(null); void refresh(); },
    onError: () => toast.error("Non è stato possibile eliminare la sessione."),
  });
  return (
    <main className="min-h-screen bg-background">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b px-6 py-4 sm:flex sm:justify-between">
        <Logo />
        <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}><LogOut className="h-4 w-4" /> Esci</Button>
      </header>
      <div className="mx-auto max-w-3xl px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">Le tue sessioni</h1>
          <Button variant="outline" asChild><a href="/pubblica-pdf" target="_blank" rel="noopener"><FileText className="h-4 w-4" /> Pubblica PDF</a></Button>
          <Button variant="outline" asChild><Link to="/agenda"><CalendarDays className="h-4 w-4" /> Agenda</Link></Button>
          <Button variant="outline" asChild><a href="/archivio">Archivio</a></Button>
          <Button variant="outline" asChild><Link to="/alunni"><FileSpreadsheet className="h-4 w-4" /> Alunni e classi</Link></Button>
          <Button variant="outline" asChild><Link to="/dati-scuola">Dati scuola</Link></Button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="mt-6 grid gap-3 rounded-2xl border bg-card p-5 sm:grid-cols-2">
          <Input aria-label="Classe" placeholder="Classe (es. 4C LI)" value={classe} onChange={(e) => setClasse(e.target.value)} maxLength={CLASS_MAX} required />
          <SceltaSigla kind={tipoCorso || null} value={codiceCorso} onChange={setCodiceCorso} />
          <Input aria-label="Anno scolastico" placeholder="Anno scolastico (es. 2026/2027)" value={annoScolastico} onChange={(e) => setAnnoScolastico(e.target.value)} maxLength={9} required />
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-medium">Tipo di corso</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(CORSI) as CorsoKind[]).map((k) => (
                <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 ${tipoCorso === k ? "border-primary bg-background" : "border-border"}`}>
                  <input type="radio" name="tipo-corso" className="mt-1" checked={tipoCorso === k} onChange={() => setTipoCorso(k)} required />
                  <span>
                    <span className="block font-semibold">{CORSI[k].scelta}</span>
                    <span className="block text-xs text-muted-foreground">{CORSI[k].breve}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {tipoCorso && <div className="sm:col-span-2"><CampiDate sedute={seduteDelCorso(tipoCorso)} date={datePreviste} onChange={setDatePreviste} orari={orariPrevisti} onOrariChange={setOrariPrevisti} aule={aulePreviste} onAuleChange={setAulePreviste} auleUsate={list.data?.map((x) => x.planned_rooms)} /></div>}
          <Input placeholder="Titolo della lezione (opzionale)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
          <Button type="submit" disabled={create.isPending} className="shrink-0 sm:col-span-2 sm:justify-self-start"><Plus className="h-4 w-4" /> Crea Nuova Sessione</Button>
        </form>
        <label className="mt-8 flex flex-wrap items-center gap-2 text-sm font-semibold">
          Anno scolastico
          <select className="h-9 rounded-md border bg-background px-2 text-sm" value={filtroAnno} onChange={(e) => setFiltroAnno(e.target.value)}>
            {anni.map((a) => <option key={a} value={a}>{a}</option>)}
            <option value="">Tutti gli anni</option>
          </select>
        </label>
        <div className="mt-3"><ArchiviaSvolti /></div>
        <ul className="mt-3 space-y-3">
          {active.map((s) => (
            <CartaSessione key={s.id} s={s}>
              <Link to="/regia/$code" params={{ code: s.code }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-t-xl px-5 py-4 transition-colors hover:bg-accent">
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold tracking-widest">{s.code}</p>
                  <p className="truncate text-sm text-muted-foreground">{[classCourseLabel(s), etichettaCorso(s), s.title ?? "Senza titolo"].filter(Boolean).join(" · ")} · {new Date(s.created_at).toLocaleDateString("it-IT")}</p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
              <div className="flex flex-wrap gap-2 border-t px-5 py-3">
                <div className="w-full empty:hidden"><DataCorsoStato s={s} /></div>
                <Button variant="outline" size="sm" disabled={saving === s.id} onClick={() => { void save(s); }}><Download className="h-4 w-4" /> Salva sessione</Button>
                <DatePreviste s={s} />
                <PulsanteArchivia s={s} />
                <Partecipanti sessionId={s.id} anno={s.school_year} size="sm" />
                <Button variant="outline" size="sm" className="text-destructive" disabled={setTrashed.isPending} onClick={() => setTrashed.mutate({ s, trash: true })}><Trash2 className="h-4 w-4" /> Cancella sessione</Button>
              </div>
            </CartaSessione>
          ))}
          {list.data && active.length === 0 && <p className="text-muted-foreground">Nessuna sessione attiva per la scelta fatta.</p>}
        </ul>
        {trashed.length > 0 && (
          <section className="mt-12" aria-labelledby="cestino">
            <h2 id="cestino" className="flex items-center gap-2 text-xl font-bold"><Trash2 className="h-5 w-5 text-muted-foreground" /> Cestino</h2>
            <p className="mt-1 text-sm text-muted-foreground">Le sessioni cancellate restano qui con tutti i post-it finché non le elimini definitivamente.</p>
            <ul className="mt-4 space-y-3">
              {trashed.map((s) => (
                <li key={s.id} className="rounded-xl border border-dashed bg-card/50 px-5 py-4">
                  <p className="font-display text-lg font-bold tracking-widest text-muted-foreground">{s.code}</p>
                  <p className="truncate text-sm text-muted-foreground">{[classCourseLabel(s), s.title ?? "Senza titolo"].filter(Boolean).join(" · ")} · {new Date(s.created_at).toLocaleDateString("it-IT")}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" disabled={setTrashed.isPending} onClick={() => setTrashed.mutate({ s, trash: false })}><RotateCcw className="h-4 w-4" /> Ripristina</Button>
                    <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleting(s)}><Trash2 className="h-4 w-4" /> Elimina definitivamente</Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <AlertDialog open={!!deleting} onOpenChange={(o) => { if (!o && !remove.isPending) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare per sempre la sessione {deleting?.code}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              {passi.length ? (
                <div className="space-y-2 text-sm">
                  <p className="font-semibold text-foreground">Non puoi ancora eliminarla: a questo corso sono collegate altre sedute.</p>
                  <p>Cosa devi fare, prima di eliminare questa:</p>
                  <ol className="list-decimal space-y-1 pl-5">{passi.map((x) => <li key={x}>{x}</li>)}</ol>
                  <p>Attenzione: eliminando quelle sedute perdi anche le loro presenze e i loro post-it. Se ti servono, usa prima "Salva sessione". Se non vuoi perderle, lascia questa nel Cestino.</p>
                </div>
              ) : (
                <p>Vuoi eliminare definitivamente la sessione {deleting?.code}{deleting?.title ? ` «${deleting.title}»` : ""} e tutti i suoi post-it? L'operazione non è reversibile.</p>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>{passi.length ? "Ho capito" : "Annulla"}</AlertDialogCancel>
            {!passi.length && <AlertDialogAction disabled={remove.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(e) => { e.preventDefault(); if (deleting) remove.mutate(deleting); }}>Elimina definitivamente</AlertDialogAction>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
