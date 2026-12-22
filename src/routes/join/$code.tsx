import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useParticipant } from "@/hooks/use-participant";
import { useSessionByCode, useSessionRealtime } from "@/hooks/use-session-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/Logo";
import { TimerRing } from "@/components/TimerRing";
import { Label } from "@/components/ui/label";
import type { Session } from "@/lib/safeboard";
import { canSubmitPost, countWords, isValidSubmission, NOTE_COLORS, readingSeconds, SIGNATURE_MAX, signatureMissing, SUBTITLE_MAX, TITLE_MAX, wordCountState, WORDS_MAX, type NoteColor } from "@/lib/safeboard";

export const Route = createFileRoute("/join/$code")({
  head: () => ({
    meta: [
      { title: "Invia un contributo anonimo — SafeBoard" },
      { name: "description", content: "Scrivi il tuo post-it anonimo per la classe." },
      { property: "og:title", content: "Invia un contributo anonimo — SafeBoard" },
      { property: "og:description", content: "Scrivi il tuo post-it anonimo per la classe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Join,
});

const empty = { title: "", subtitle: "", description: "" };
const MISSING_SIGNATURE = "Manca cognome e nome (visibile solo in regia)";

function Join() {
  const { code } = Route.useParams();
  const session = useSessionByCode(code);
  const s = session.data;
  useSessionRealtime(code, s?.id);
  const participant = useParticipant(s?.id);
  const [v, setV] = useState(empty);
  const [color, setColor] = useState<NoteColor>("yellow");
  const [signer, setSigner] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (session.isLoading) return <Shell><p>Caricamento sessione…</p></Shell>;
  if (!s) return <Shell><p className="text-center text-lg">Sessione <b>{code}</b> non trovata. Controlla il codice sullo schermo.</p></Shell>;

  if (participant.count.isError || participant.storageError) return <Shell session={s}><p>Impossibile verificare gli invii. Consenti la memorizzazione nel browser e ricarica la pagina.</p></Shell>;
  if (!participant.token || participant.count.isPending) return <Shell session={s}><p>Preparazione del tuo accesso anonimo…</p></Shell>;
  const submissionCount = participant.count.data ?? 0;
  const allowed = canSubmitPost(s.locked, s.allow_multiple_submissions, submissionCount);

  if (sent || (!allowed && submissionCount > 0))
    return (
      <Shell session={s}>
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-success" />
          <h1 className="mt-4 text-3xl font-bold">Inviato!</h1>
          <p className="mt-2 text-lg text-muted-foreground">Guarda lo schermo principale.</p>
          <Button size="lg" className="mt-8 h-14 w-full text-lg" disabled={!allowed} onClick={() => { setV(empty); setSent(false); }}>Invia un altro contributo</Button>
          {!allowed && <p className="mt-3 text-sm text-muted-foreground">{s.locked ? "La sessione è chiusa ai nuovi invii." : "Hai già inviato il tuo contributo. In attesa che il formatore sblocchi nuovi invii."}</p>}
        </div>
      </Shell>
    );

  if (s.locked)
    return <Shell session={s}><div className="text-center"><Lock className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-4 text-lg">Il formatore ha chiuso gli invii per questa sessione.</p></div></Shell>;

  const words = countWords(v.description);
  const ws = wordCountState(words);
  const valid = isValidSubmission(v);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || !allowed || busy || !participant.token) return;
    if (signatureMissing(s.require_signature, signer)) { setError(MISSING_SIGNATURE); return; }
    setBusy(true); setError("");
    const { error: err } = await supabase.rpc("submit_session_post", { _session_id: s.id, _participant_token: participant.token, _title: v.title.trim(), _subtitle: v.subtitle.trim(), _description: v.description.trim(), _color: color, _read_seconds: readingSeconds({ title: v.title.trim(), subtitle: v.subtitle.trim(), description: v.description.trim() }), ...(s.require_signature ? { _signer_name: signer.trim() } : {}) });
    await participant.count.refetch();
    setBusy(false);
    if (err) setError(err.message.includes("SIGNATURE_REQUIRED") ? MISSING_SIGNATURE : err.message.includes("SUBMISSION_LIMIT") ? "Hai già inviato il tuo contributo. Attendi lo sblocco dalla Regia." : "Invio non riuscito. La sessione potrebbe essere stata chiusa.");
    else setSent(true);
  };

  return (
    <Shell session={s}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <p className="text-sm font-semibold tracking-widest text-primary">SESSIONE {code}</p>
          <h1 className="mt-1 text-2xl font-bold">{s.title ?? (s.require_signature ? "Il tuo contributo" : "Il tuo contributo anonimo")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{s.require_signature ? "Il tuo nome lo vede solo il formatore: non compare sullo schermo." : "Nessun nome, nessuna registrazione."}</p>
        </div>
        <Field id="t" label="Argomento" count={`${v.title.length}/${TITLE_MAX}`}>
          <Input id="t" required maxLength={TITLE_MAX} placeholder="Scrivi brevemente l'argomento della domanda" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className="h-12 text-base" />
        </Field>
        <Field id="s" label="Sottotitolo" count={`${v.subtitle.length}/${SUBTITLE_MAX}`}>
          <Input id="s" required maxLength={SUBTITLE_MAX} value={v.subtitle} onChange={(e) => setV({ ...v, subtitle: e.target.value })} className="h-12 text-base" />
        </Field>
        <div className="space-y-2">
          <div className="flex justify-between"><Label htmlFor="d">Descrizione del problema</Label>
            <span className={`text-sm font-semibold ${ws === "good" ? "text-success" : ws === "over" ? "text-destructive" : "text-muted-foreground"}`}>{words} / {WORDS_MAX} parole</span></div>
          <Textarea id="d" required rows={5} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} className="text-base" />
          {ws === "over" && <p className="text-sm text-destructive">Hai superato il limite di {WORDS_MAX} parole.</p>}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Colore del post-it</legend>
          <div className="grid grid-cols-4 gap-2">
            {NOTE_COLORS.map((c) => (
              <button key={c.id} type="button" onClick={() => setColor(c.id)} aria-pressed={color === c.id}
                className={`flex flex-col items-center gap-1 rounded-xl p-2 text-xs ${color === c.id ? "bg-accent ring-2 ring-primary" : ""}`}>
                <span className={`h-10 w-10 rounded-lg ${c.bg}`} />{c.label}
              </button>
            ))}
          </div>
        </fieldset>
        {s.require_signature && (
          <div className="space-y-2">
            <Label htmlFor="n">Cognome e Nome (visibile solo in regia)</Label>
            <Input id="n" maxLength={SIGNATURE_MAX} autoComplete="name" autoCapitalize="characters" value={signer} onChange={(e) => { setSigner(e.target.value.toUpperCase()); if (error === MISSING_SIGNATURE) setError(""); }} className="h-12 text-base uppercase" />
          </div>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="h-14 w-full text-lg font-semibold" disabled={!valid || !allowed || busy}>{s.require_signature ? "Invia" : "Invia in Anonimo"}</Button>
      </form>
    </Shell>
  );
}

function Field({ id, label, count, children }: { id: string; label: string; count: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between"><Label htmlFor={id}>{label}</Label><span className="text-xs text-muted-foreground">{count}</span></div>
      {children}
    </div>
  );
}

function Shell({ children, session }: { children: React.ReactNode; session?: Session }) {
  return <main className="min-h-screen bg-background px-5 py-8"><div className="mx-auto max-w-md"><div className="mb-8"><Logo /></div>{session && <TimerRing session={session} />}{children}</div></main>;
}
