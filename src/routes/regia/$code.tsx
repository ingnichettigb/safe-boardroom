/**
 * File:        $code.tsx
 * Percorso:    src/routes/regia/$code.tsx
 * Ultima mod.: 30/12/2026
 * Modifica:    Pulsante "Attestati" accanto a "Registro" per aprire subito gli attestati del corso.
 * Scopo:       Regia formatore: moderazione, timer, LIM, presenze, registro e gradimento.
 */
import { DataCorsoStato } from "@/features/date-previste/svolto/DataCorsoStato";
import { DatePreviste } from "@/features/date-previste/dialogo/DatePreviste";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Award, Check, Target, Pencil, Trash2, MonitorUp, Maximize2, X, FileDown, FileText, AlertTriangle, PenLine, Users, BookOpen, Eye, EyeOff, UserRound } from "lucide-react";
import { RegiaTimer } from "@/components/RegiaTimer";
import { RegiaGuide } from "@/components/RegiaGuide";
import { CarouselControl, CarouselRounds } from "@/components/CarouselControl";
import { useCarouselControls, useCarouselDriver, useCarouselReader, useLeader } from "@/hooks/use-carousel";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useScrollSync } from "@/hooks/use-scroll-sync";
import { useAuthors, usePosts, useSessionByCode, useSessionRealtime, useSignatures } from "@/hooks/use-session-data";
import { NoteCard } from "@/components/NoteCard";
import { PostNumber } from "@/components/PostNumber";
import { Logo } from "@/components/Logo";
import { BadgeRegia } from "@/features/test/identita/BadgeRegia";
import { SecondaSeduta } from "@/features/registro/SecondaSeduta";
import { etichettaCorso } from "@/features/registro/sedute";
import { SpeechButton } from "@/components/SpeechButton";
import { authorLabel, type PostAuthor } from "@/features/presenze/aula";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { carouselOrder, carouselPace, readingSeconds, nextFeaturedPostId, numberedApprovedPosts, noteColor, findBannedWords, countWords, SUBTITLE_MAX, TITLE_MAX, WORDS_MAX, classCourseLabel, type Post, type NumberedPost } from "@/lib/safeboard";
import { PulsanteQrUnico } from "@/features/ingresso/PulsanteQrUnico";
import { apriSuSecondoSchermo } from "@/lib/secondo-schermo";

export const Route = createFileRoute("/regia/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Regia ${params.code} — SafeBoard` },
      { name: "description", content: "Modera i contributi della classe." },
      { property: "og:title", content: "Regia — SafeBoard" },
      { property: "og:description", content: "Modera i contributi della classe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Regia,
});

function Regia() {
  const { code } = Route.useParams();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const session = useSessionByCode(code);
  const s = session.data;
  const posts = usePosts(user ? s?.id : undefined);
  const signatures = useSignatures(user && s?.owner_id === user.id ? s.id : undefined);
  const authors = useAuthors(user && s?.owner_id === user.id ? s.id : undefined);
  // Off at every page load: the real author never shows by accident on a shared screen.
  const [showAuthor, setShowAuthor] = useState(false);
  useSessionRealtime(code, user ? s?.id : undefined);
  useScrollSync(code, !!user && s?.owner_id === user.id);
  const [editing, setEditing] = useState<Post | null>(null);
  const owner = !!user && s?.owner_id === user.id;
  const approved = numberedApprovedPosts(posts.data ?? []);
  const approvedIds = approved.map((p) => p.id);
  // One Regia page leads: it reads aloud and steps the carousel; projector windows only back it up.
  const leader = useLeader(`safeboard-regia-${code}`, owner);
  const hold = useCarouselReader(owner ? s : undefined, approved, owner && leader);
  useCarouselDriver(code, s, approved, { enabled: owner && posts.isSuccess, primary: leader, hold });
  const carousel = useCarouselControls(code, s, approvedIds);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!user || !s || s.owner_id !== user.id)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Sessione non disponibile o accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );

  const names = signatures.data ?? {};
  const realAuthors = authors.data ?? {};
  const refresh = () => { qc.invalidateQueries({ queryKey: ["posts", s.id] }); qc.invalidateQueries({ queryKey: ["signatures", s.id] }); qc.invalidateQueries({ queryKey: ["authors", s.id] }); qc.invalidateQueries({ queryKey: ["session", code] }); };
  const pending = posts.data?.filter((p) => p.status === "pending") ?? [];
  const centerId = carouselOrder(s, approvedIds)[0];
  // A click sends the post-it to the centre of the LIM (A2); from there it goes on turning with the others.
  const sendToCenter = async (p: Post) => {
    await carousel.center(p.id);
    if (!p.discussed) await markDiscussed(p, true);
  };

  const approve = async (p: Post) => {
    const { error } = await supabase.from("posts").update({ status: "approved", approved_at: new Date().toISOString() }).eq("id", p.id);
    if (error) toast.error("Approvazione non riuscita"); refresh();
  };
  const discard = async (p: Post) => {
    if (s.featured_post_id === p.id) await supabase.from("sessions").update({ featured_post_id: null }).eq("id", s.id);
    const { error } = await supabase.from("posts").delete().eq("id", p.id);
    if (error) toast.error("Eliminazione non riuscita"); refresh();
  };
  const toggleFeature = async (p: Post) => {
    const next = nextFeaturedPostId(s.featured_post_id, p.id);
    const featuring = next !== null;
    const { error } = await supabase.from("sessions").update({ featured_post_id: next }).eq("id", s.id);
    if (error) { toast.error("Zoom non riuscito"); return; }
    if (featuring && !p.discussed) await markDiscussed(p, true);
    refresh();
  };
  const toggleLock = async (locked: boolean) => { await supabase.from("sessions").update({ locked }).eq("id", s.id); refresh(); };
  const markDiscussed = async (p: Post, discussed: boolean) => {
    const { error } = await supabase.from("posts").update({ discussed }).eq("id", p.id);
    if (error) toast.error("Contrassegno non salvato");
    refresh();
  };
  const updateControls = async (changes: { allow_multiple_submissions?: boolean; projector_speech_visible?: boolean; require_signature?: boolean }) => {
    const { error } = await supabase.from("sessions").update(changes).eq("id", s.id);
    if (error) toast.error("Impostazione non salvata");
    refresh();
  };

  return (
    <>
    <main className="min-h-screen bg-background print:hidden">
      <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
        <Link to="/" className="text-muted-foreground hover:text-foreground" aria-label="Indietro"><ArrowLeft className="h-5 w-5" /></Link>
        <Logo />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          {s.planned_rooms?.[(s.sitting ?? 1) - 1]?.trim() && <p className="text-sm text-muted-foreground">Aula: {s.planned_rooms[(s.sitting ?? 1) - 1]}</p>}
          {classCourseLabel(s) && <p className="truncate text-sm font-semibold">{[classCourseLabel(s), etichettaCorso(s)].filter(Boolean).join(" · ")}</p>}
          <DataCorsoStato s={s} />
          {s.title && <p className="truncate text-sm text-muted-foreground">{s.title}</p>}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <DatePreviste s={s} />
          <RegiaTimer session={s} onChange={refresh} />
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={s.locked} onCheckedChange={toggleLock} aria-label="Blocca nuovi invii" /> Blocca nuovi invii
          </label>
          <Button variant="secondary" onClick={() => window.print()} disabled={approved.length === 0}><FileDown className="h-4 w-4" /> Scarica Riepilogo (PDF / Stampa)</Button>
          <PulsanteQrUnico code={s.code} />
          <Button onClick={() => { const w = apriSuSecondoSchermo(`/projector/${s.code}`, `safeboard-lim-${s.code}`, "popup,width=1280,height=800"); if (!w) toast.error("Il browser ha bloccato la finestra: consenti i popup per questo sito."); }}><MonitorUp className="h-4 w-4" /> Proietta su LIM (Nuova Finestra)</Button>
          <Button variant="outline" asChild>
            <a href={`/projector/${s.code}`} target="_blank" rel="noopener"><Maximize2 className="h-4 w-4" /> Vedi Proiettore in Scheda</a>
          </Button>
          <Button variant="outline" onClick={() => { const w = window.open(`/aula/${s.code}`, `safeboard-presenze-${s.code}`); if (!w) toast.error("Il browser ha bloccato la scheda: consenti i popup per questo sito."); else w.focus(); }}><Users className="h-4 w-4" /> Presenze</Button>
          <Button variant="outline" onClick={() => { const w = window.open(`/registro/${s.code}`, `safeboard-registro-${s.code}`); if (!w) toast.error("Il browser ha bloccato la scheda: consenti i popup per questo sito."); else w.focus(); }}><BookOpen className="h-4 w-4" /> Registro</Button>
          <Button variant="outline" onClick={() => { const w = window.open(`/registro/${s.code}?attestati=1`, `safeboard-attestati-${s.code}`); if (!w) toast.error("Il browser ha bloccato la scheda: consenti i popup per questo sito."); else w.focus(); }}><Award className="h-4 w-4" /> Attestati</Button>
          <Button variant="outline" asChild>
            <a href="/pubblica-pdf" target="_blank" rel="noopener"><FileText className="h-4 w-4" /> Pubblica PDF</a>
          </Button>
          <Button variant="outline" asChild>
            <a href={`/gradimento-regia/${s.code}`} target="_blank" rel="opener">Gradimento</a>
          </Button>
          <Button variant="outline" asChild>
            <a href={`/test-regia/${s.code}`} target="_blank" rel="opener">Test<BadgeRegia sessionId={s.id} /></a>
          </Button>
          {user && <SecondaSeduta s={s} userId={user.id} />}
          <RegiaGuide />
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-b bg-card/40 px-6 py-4">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={s.allow_multiple_submissions} onCheckedChange={(value) => updateControls({ allow_multiple_submissions: value })} aria-label="Consenti invii multipli" /> Consenti invii multipli
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={s.projector_speech_visible} onCheckedChange={(value) => updateControls({ projector_speech_visible: value })} aria-label="Mostra Leggi sul Proiettore" /> Mostra Leggi sul Proiettore
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={s.require_signature} onCheckedChange={(value) => updateControls({ require_signature: value })} aria-label="Firma alunno" /> Firma alunno
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={showAuthor} onCheckedChange={setShowAuthor} aria-label="Mostra autore reale" /> {showAuthor ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />} Mostra autore reale
        </label>
        <CarouselControl pace={carouselPace(s)} onChange={(v) => { void carousel.setPace(v); }} />
        <CarouselRounds rounds={s.carousel_rounds} />
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={s.carousel_auto_read} onCheckedChange={(value) => { void carousel.setAutoRead(value); }} aria-label="Leggi automatico" /> Leggi automatico
        </label>
        <p className="text-xs text-muted-foreground">{s.require_signature ? "Firma obbligatoria: il nome lo vedi solo tu, mai sul proiettore." : "Invii anonimi."} {s.allow_multiple_submissions ? "Gli studenti possono inviare altri contributi." : "Un solo contributo per studente, fino al tuo sblocco."} Il blocco generale prevale.</p>
      </div>
      <div className="grid gap-6 p-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">In Attesa di Approvazione <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm">{pending.length}</span></h2>
          <div className="space-y-4">
            {pending.length === 0 && <Empty text="I contributi degli studenti compariranno qui." />}
            {pending.map((p) => {
              const bad = findBannedWords(`${p.title} ${p.subtitle} ${p.description}`);
              return (
              <div key={p.id} className="space-y-3">
                {bad.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning px-3 py-1 text-xs font-bold text-warning-foreground">
                    <AlertTriangle className="h-3.5 w-3.5" /> Linguaggio inappropriato: {bad.join(", ")}
                  </span>
                )}
                <div className={`rounded-2xl ${p.discussed ? "discussed-note" : ""}`}><NoteCard post={p} /></div>
                <Signer name={names[p.id]} />
                {showAuthor && <RealAuthor author={realAuthors[p.id]} />}
                {p.discussed && <p className="text-sm font-semibold text-discussed">✓ Già visto</p>}
                <div className="flex flex-wrap gap-2">
                  <SpeechButton post={p} onRead={() => { if (!p.discussed) void markDiscussed(p, true); }} />
                  <Button size="sm" variant="secondary" onClick={() => markDiscussed(p, !p.discussed)}>{p.discussed ? "Segna da vedere" : "Segna già visto"}</Button>
                  <Button size="sm" className="bg-success text-success-foreground hover:bg-success/90" onClick={() => approve(p)}><Check className="h-4 w-4" /> Approva e Proietta</Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /> Modifica</Button>
                  <Button size="sm" variant="destructive" onClick={() => discard(p)}><Trash2 className="h-4 w-4" /> Scarta</Button>
                </div>
              </div>
              );
            })}
          </div>
        </section>
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">Pubblicati sul Proiettore <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm">{approved.length}</span></h2>
          <p className="mb-4 text-sm text-muted-foreground">Clicca un post-it per portarlo al centro della LIM: poi riprende a girare con gli altri. Con «Zoom» lo apri a tutto schermo (il carosello aspetta finché lo chiudi). Puoi farlo anche dal Proiettore: Regia, scheda e LIM restano allineati.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {approved.length === 0 && <Empty text="Nessun post-it pubblicato." />}
            {approved.map((p) => {
              const on = s.featured_post_id === p.id;
              const centered = centerId === p.id;
              return (
                <div key={p.id} data-post-anchor={p.id} className="group relative scroll-mt-28">
                  <button type="button" onClick={() => { void sendToCenter(p); }} aria-label={`Porta al centro della LIM il post-it ${p.publication_number}`} className={`block w-full rounded-2xl text-left ring-offset-4 ring-offset-background transition ${p.discussed ? "discussed-note" : ""} ${centered ? "ring-4 ring-primary" : "hover:ring-2 hover:ring-ring"}`}>
                    <NoteCard post={p} number={p.publication_number} />
                  </button>
                  <div className="absolute right-3 top-3 flex items-center gap-2">
                    {centered && <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground"><Target className="h-3 w-3" /> Al centro</span>}
                    <button type="button" onClick={() => toggleFeature(p)} aria-pressed={on} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}>
                      {on ? <><X className="h-3 w-3" /> In Evidenza</> : <><Maximize2 className="h-3 w-3" /> Zoom</>}
                    </button>
                  </div>
                  <div className="mt-3"><Signer name={names[p.id]} /></div>
                  {showAuthor && <div className="mt-3"><RealAuthor author={realAuthors[p.id]} /></div>}
                  {p.discussed && <p className="mt-3 text-sm font-semibold text-discussed">✓ Già visto</p>}
                  <div className="mt-3 flex flex-wrap gap-2 pr-8">
                    <SpeechButton post={p} onRead={() => { if (!p.discussed) void markDiscussed(p, true); }} />
                    <Button size="sm" variant="secondary" onClick={() => markDiscussed(p, !p.discussed)}>{p.discussed ? "Segna da vedere" : "Segna già visto"}</Button>
                  </div>
                  <button type="button" onClick={() => discard(p)} className="absolute bottom-3 right-3 rounded-md p-1.5 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground" aria-label="Rimuovi dal proiettore"><Trash2 className="h-4 w-4" /></button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      {editing && <EditDialog post={editing} signer={names[editing.id]} onClose={() => setEditing(null)} onSaved={refresh} />}
    </main>
    <PrintReport title={s.title} classe={classCourseLabel(s)} code={s.code} date={s.created_at} posts={approved} names={names} />
    </>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="col-span-full rounded-2xl border border-dashed p-10 text-center text-muted-foreground">{text}</div>;
}

function Signer({ name }: { name: string | undefined }) {
  if (!name) return null;
  return <p className="flex items-center gap-1.5 text-sm font-semibold"><PenLine className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 break-words">{name}</span><span className="font-normal text-muted-foreground">· solo in regia</span></p>;
}

function RealAuthor({ author }: { author: PostAuthor | undefined }) {
  return (
    <p className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${author ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
      <UserRound className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{authorLabel(author)}</span>
    </p>
  );
}

function EditDialog({ post, signer, onClose, onSaved }: { post: Post; signer: string | undefined; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ title: post.title, subtitle: post.subtitle, description: post.description });
  const words = countWords(v.description);
  const save = async () => {
    // The text changed: so does the time the carousel on "Auto" leaves it in the centre.
    const { error } = await supabase.from("posts").update({ ...v, read_seconds: readingSeconds(v) }).eq("id", post.id);
    if (error) { toast.error("Salvataggio non riuscito"); return; }
    onSaved(); onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Modifica contributo</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Signer name={signer} />
          <div className="space-y-2"><Label htmlFor="et">Titolo</Label><Input id="et" maxLength={TITLE_MAX} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="es">Sottotitolo</Label><Input id="es" maxLength={SUBTITLE_MAX} value={v.subtitle} onChange={(e) => setV({ ...v, subtitle: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="ed">Descrizione</Label><Textarea id="ed" rows={5} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
            <p className="text-right text-xs text-muted-foreground">{words} / {WORDS_MAX} parole</p></div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Annulla</Button>
          <Button onClick={save} disabled={!v.title.trim() || !v.subtitle.trim() || words === 0 || words > WORDS_MAX}>Salva</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PrintReport({ title, classe, code, date, posts, names }: { title: string | null; classe?: string; code: string; date: string; posts: NumberedPost[]; names: Record<string, string | undefined> }) {
  const signed = posts.some((p) => names[p.id]);
  return (
    <section className="hidden bg-paper p-8 text-note-ink print:block">
      <header className="mb-6 border-b-2 border-note-ink pb-4">
        <p className="text-xs font-semibold uppercase tracking-widest">SafeBoard By Ing. Nichetti Gian Battista · Riepilogo della sessione {code}</p>
        <h1 className="mt-1 text-3xl font-bold">{title ?? "Lezione senza titolo"}</h1>
        {classe && <p className="mt-1 text-sm font-semibold">{classe}</p>}
        <p className="mt-1 text-sm">{new Date(date).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {posts.length} contributi approvati</p>
      </header>
      <ol className="grid grid-cols-2 gap-4">
        {posts.map((p) => {
          const c = noteColor(p.color);
          return (
            <li key={p.id} className={`flex flex-col break-inside-avoid rounded-lg border-l-8 ${c.border} border border-note-ink/20 p-4`}>
              <h2 className="text-lg font-bold leading-tight">{p.title}</h2>
              <p className="text-sm font-semibold opacity-75">{p.subtitle}</p>
              <p className="mt-2 text-sm leading-relaxed">{p.description}</p>
              {names[p.id] && <p className="mt-2 text-sm font-semibold">Firma: {names[p.id]}</p>}
              <PostNumber number={p.publication_number} />
            </li>
          );
        })}
      </ol>
      <footer className="mt-8 text-xs opacity-60">{signed ? "Contributi raccolti con SafeBoard. Le firme sono riservate al formatore e non sono state proiettate." : "Contributi raccolti in forma anonima con SafeBoard."}</footer>
    </section>
  );
}
