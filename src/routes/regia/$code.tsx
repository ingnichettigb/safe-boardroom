import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Check, Pencil, Trash2, MonitorUp, Maximize2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePosts, useSessionByCode, useSessionRealtime } from "@/hooks/use-session-data";
import { NoteCard } from "@/components/NoteCard";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { countWords, SUBTITLE_MAX, TITLE_MAX, WORDS_MAX, type Post } from "@/lib/safeboard";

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
  useSessionRealtime(code, user ? s?.id : undefined);
  const [editing, setEditing] = useState<Post | null>(null);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!user || !s || s.owner_id !== user.id)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Sessione non disponibile o accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );

  const refresh = () => { qc.invalidateQueries({ queryKey: ["posts", s.id] }); qc.invalidateQueries({ queryKey: ["session", code] }); };
  const pending = posts.data?.filter((p) => p.status === "pending") ?? [];
  const approved = (posts.data?.filter((p) => p.status === "approved") ?? []).sort((a, b) => (a.approved_at ?? "").localeCompare(b.approved_at ?? ""));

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
    await supabase.from("sessions").update({ featured_post_id: s.featured_post_id === p.id ? null : p.id }).eq("id", s.id);
    refresh();
  };
  const toggleLock = async (locked: boolean) => { await supabase.from("sessions").update({ locked }).eq("id", s.id); refresh(); };

  return (
    <main className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
        <Link to="/" className="text-muted-foreground hover:text-foreground" aria-label="Indietro"><ArrowLeft className="h-5 w-5" /></Link>
        <Logo />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          {s.title && <p className="truncate text-sm text-muted-foreground">{s.title}</p>}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={s.locked} onCheckedChange={toggleLock} aria-label="Blocca nuovi invii" /> Blocca nuovi invii
          </label>
          <Button asChild>
            <a href={`/projector/${s.code}`} target="_blank" rel="noopener"><MonitorUp className="h-4 w-4" /> Apri Schermo Proiettore</a>
          </Button>
        </div>
      </header>
      <div className="grid gap-6 p-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">In Attesa di Approvazione <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm">{pending.length}</span></h2>
          <div className="space-y-4">
            {pending.length === 0 && <Empty text="I contributi degli studenti compariranno qui." />}
            {pending.map((p) => (
              <div key={p.id} className="space-y-3">
                <NoteCard post={p} />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="bg-success text-success-foreground hover:bg-success/90" onClick={() => approve(p)}><Check className="h-4 w-4" /> Approva e Proietta</Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /> Modifica</Button>
                  <Button size="sm" variant="destructive" onClick={() => discard(p)}><Trash2 className="h-4 w-4" /> Scarta</Button>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">Pubblicati sul Proiettore <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm">{approved.length}</span></h2>
          <p className="mb-4 text-sm text-muted-foreground">Clicca un post-it per metterlo In Evidenza a tutto schermo. Clicca di nuovo per tornare alla griglia.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {approved.length === 0 && <Empty text="Nessun post-it pubblicato." />}
            {approved.map((p) => {
              const on = s.featured_post_id === p.id;
              return (
                <div key={p.id} className="group relative">
                  <button type="button" onClick={() => toggleFeature(p)} className={`block w-full rounded-2xl text-left ring-offset-4 ring-offset-background transition ${on ? "ring-4 ring-primary" : "hover:ring-2 hover:ring-ring"}`}>
                    <NoteCard post={p} />
                    <span className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                      {on ? <><X className="h-3 w-3" /> In Evidenza</> : <><Maximize2 className="h-3 w-3" /> Zoom</>}
                    </span>
                  </button>
                  <button type="button" onClick={() => discard(p)} className="absolute bottom-3 right-3 rounded-md p-1.5 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground" aria-label="Rimuovi dal proiettore"><Trash2 className="h-4 w-4" /></button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      {editing && <EditDialog post={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </main>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="col-span-full rounded-2xl border border-dashed p-10 text-center text-muted-foreground">{text}</div>;
}

function EditDialog({ post, onClose, onSaved }: { post: Post; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ title: post.title, subtitle: post.subtitle, description: post.description });
  const words = countWords(v.description);
  const save = async () => {
    const { error } = await supabase.from("posts").update(v).eq("id", post.id);
    if (error) { toast.error("Salvataggio non riuscito"); return; }
    onSaved(); onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Modifica contributo</DialogTitle></DialogHeader>
        <div className="space-y-4">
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
