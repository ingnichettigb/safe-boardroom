/* ==========================================================================
 * Titolo:         RegiaGradimento.tsx
 * Revisione:      05
 * Data revisione: 27/12/2026
 * Percorso:       src/features/gradimento/RegiaGradimento.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Regia del gradimento.
 * Modifiche:      Testi della versione pubblicata e pulsante Modifica domande.
 *                 03: con «Mostra autore» compaiono le note dell'alunno.
 *                 05: pulsante «Importa gradimento da Excel».
 *                 04: pulsante «Stampa gradimento in bianco».
 * ========================================================================== */
import { stampaConNome } from "@/lib/stampa";
import { CORSI, type CorsoKind } from "@/features/registro/corsi";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { primaDellUltimaSeduta } from "@/features/registro/corsi";
import { apriSuSecondoSchermo } from "@/lib/secondo-schermo";
import { MonitorUp, Maximize2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { useRoom } from "@/features/presenze/use-presenze";
import { seatLabel } from "@/features/presenze/aula";
import { classCourseLabel } from "@/lib/safeboard";
import { NoteAlunno, useNoteCorso } from "@/features/note/NoteNelGradimento";
import { db } from "./db";
import { ImportaGradimento } from "./ImportaGradimento";
import { SuCarta } from "./SuCarta";
import { useAutori, useGradimento } from "./use-gradimento";
import { formattaMedia, ordinaSchede, riepilogo } from "./domande";
import { SchedaBiancaGradimento, Schede, Sintesi, useFoglioBianco } from "./pagine";
import { useFoglio } from "./use-foglio";

export function RegiaGradimento({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const session = useSessionByCode(code);
  const s = session.data;
  const owner = !!user && s?.owner_id === user.id;
  const id = owner ? s?.id : undefined;
  const qc = useQueryClient();
  const g = useGradimento(id);
  const room = useRoom(id);
  // Spento a ogni apertura: i nomi e i singoli autori non compaiono mai per caso a schermo.
  const [mostra, setMostra] = useState(false);
  const autori = useAutori(id, mostra);
  const noteCorso = useNoteCorso(id ?? "", s?.first_session_id, mostra && !!id);
  const [conSchede, setConSchede] = useState(false);
  const foglio = useFoglio(id, g.data?.aperto);
  const fisso = !!g.data && (g.data.aperto || g.data.schede.length > 0);
  const foglioBianco = useFoglioBianco(g.data ? id : undefined, fisso, foglio);
  const [bianca, setBianca] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!s || !owner)
    return (
      <main className="grid min-h-screen place-items-center">
        <p>
          Sessione non disponibile o accesso richiesto.{" "}
          <Link to="/" className="text-primary underline">
            Vai alla regia
          </Link>
        </p>
      </main>
    );
  if (g.isError && !g.data)
    return (
      <main className="p-8">
        <p role="alert">Gradimento non disponibile: controlla di aver eseguito gradimento.sql.</p>
      </main>
    );
  if (!g.data) return <div className="min-h-screen bg-background" />;

  const { aperto, schede, presenti } = g.data;
  const primaSeduta = primaDellUltimaSeduta(s);
  const fatte = new Set(schede.map((x) => x.participant_token));
  const mancano = presenti.filter((p) => !fatte.has(p.participant_token));
  const r = riepilogo(schede, foglio);
  const info = {
    kind: s.course_kind && s.course_kind in CORSI ? (s.course_kind as CorsoKind) : undefined,
    code: s.code,
    classe: classCourseLabel(s),
    data: new Date(s.created_at).toLocaleDateString("it-IT"),
    presenti: presenti.length,
    foglio,
  };
  const aggiorna = () => qc.invalidateQueries({ queryKey: ["gradimento", s.id] });

  const apriChiudi = async (apri: boolean) => {
    const now = new Date().toISOString();
    const { error } = await db()
      .from("satisfaction_surveys")
      .upsert({
        session_id: s.id,
        is_open: apri,
        ...(apri ? { opened_at: now, closed_at: null } : { closed_at: now }),
      });
    if (error) toast.error("Operazione non riuscita");
    void aggiorna();
  };
  const rifai = async (responseId: string) => {
    if (!window.confirm("Cancellare questa scheda? L'alunno potrà compilarla di nuovo.")) return;
    const { error } = await db().from("satisfaction_responses").delete().eq("id", responseId);
    if (error) toast.error("Cancellazione non riuscita");
    void aggiorna();
  };
  const stampa = (schedeSi: boolean) => {
    setBianca(false);
    setConSchede(schedeSi);
    setTimeout(() => stampaConNome(`${s.code}_gradimento`), 100);
  };
  const stampaBianca = () => {
    flushSync(() => setBianca(true));
    window.addEventListener("afterprint", () => setBianca(false), { once: true });
    stampaConNome(`${s.code}_gradimento_bianco`);
  };
  const proiettaQr = () => {
    const w = apriSuSecondoSchermo(
      `/gradimento-qr/${s.code}`,
      `safeboard-gradimento-qr-${s.code}`,
      "popup,width=1280,height=800",
    );
    if (!w) toast.error("Il browser ha bloccato la finestra: consenti i popup per questo sito.");
  };

  return (
    <>
      <main className="min-h-screen bg-background px-6 py-4 print:hidden">
        <header className="flex flex-wrap items-center gap-4 border-b pb-4">
          <Logo />
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          <h1 className="text-xl font-bold">Gradimento</h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button disabled={primaSeduta && !aperto} onClick={() => void apriChiudi(!aperto)}>
              {aperto ? "Chiudi gradimento" : "Apri gradimento"}
            </Button>
            <Button variant="outline" onClick={proiettaQr} disabled={!aperto}>
              <MonitorUp className="h-4 w-4" /> Proietta QR (Nuova Finestra)
            </Button>
            <Button variant="outline" asChild disabled={!aperto}>
              <a href={`/gradimento-qr/${s.code}`} target="_blank" rel="noopener">
                <Maximize2 className="h-4 w-4" /> Vedi QR in Scheda
              </a>
            </Button>
            {!primaSeduta && foglio && (
              <ImportaGradimento sessionId={s.id} quante={foglio.domande.length} onFatto={() => void aggiorna()} />
            )}
            {!primaSeduta && foglio && (
              <SuCarta sessionId={s.id} mancano={mancano} foglio={foglio} onFatto={() => void aggiorna()} />
            )}
            <Button variant="outline" disabled={!foglioBianco} onClick={stampaBianca}>
              Stampa gradimento in bianco
            </Button>
            <Button variant="outline" disabled={!schede.length} onClick={() => stampa(false)}>
              Stampa solo sintesi
            </Button>
            <Button variant="outline" disabled={!schede.length} onClick={() => stampa(true)}>
              Stampa sintesi e schede
            </Button>
          </div>
          <Button variant="outline" asChild>
            <a href="/gestione-test?g=1" target="_blank" rel="noopener">
              Modifica domande
            </a>
          </Button>
        </header>
        {primaSeduta && (
          <p className="mt-3 font-semibold text-warning">
            Corso a più sedute: il gradimento si apre nell’ultima.
          </p>
        )}
        {aperto && room.data && !room.data.published && (
          <p className="mt-3 font-semibold text-warning">
            Le presenze sono chiuse: chi non ha un banco non può compilare.{" "}
            <Link to="/aula/$code" params={{ code: s.code }} target="_blank" className="underline">
              Apri le presenze
            </Link>
          </p>
        )}
        <div className="mt-6 grid gap-8 lg:grid-cols-[360px_1fr]">
          <aside className="text-center">
            {aperto && origin && (
              <div className="inline-block rounded-2xl bg-paper p-4 shadow-sm">
                <QRCodeSVG value={`${origin}/gradimento/${s.code}`} size={260} level="M" />
              </div>
            )}
            <div className="mt-4 rounded-xl border bg-card/60 p-4">
              <p className="text-3xl font-bold tracking-tight">
                {presenti.length - mancano.length} / {presenti.length}
              </p>
              <p className="text-xs text-muted-foreground">presenti che hanno compilato</p>
              <div className="mt-3 border-t pt-3">
                {mancano.length === 0 ? (
                  <p className="font-semibold text-success">
                    ✓ Hanno compilato tutti ({presenti.length})
                  </p>
                ) : (
                  <div>
                    <p className="text-xl font-bold text-warning">
                      Mancano {mancano.length} su {presenti.length}
                    </p>
                    {!mostra && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        I nomi sono nascosti: attiva «Mostra autore» per vedere chi manca
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
            {mostra && mancano.length > 0 && (
              <div className="mt-4 text-left">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Users className="h-4 w-4 text-primary" /> Mancano ({mancano.length})
                </h2>
                <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto text-sm">
                  {mancano.map((p) => (
                    <li key={p.seat_id} className="rounded-lg bg-secondary/50 px-2.5 py-1.5">
                      <p className="font-medium leading-tight">{p.student_name}</p>
                      <p className="text-xs text-muted-foreground">{seatLabel(p.seat_id)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
          <section>
            <p className="text-lg font-semibold">
              Media generale: {formattaMedia(r.mediaGenerale)} su 4
            </p>
            <ul className="mt-2 space-y-1">
              {r.domande.map((d) => (
                <li key={d.n} className="flex items-center gap-3 text-sm">
                  <span className="w-72">
                    {d.n}. {d.titolo}
                  </span>
                  <span className="h-2 flex-1 rounded bg-secondary">
                    <span
                      className="block h-2 rounded bg-primary"
                      style={{ width: `${((d.media ?? 0) / 4) * 100}%` }}
                    />
                  </span>
                  <b className="w-10 text-right">{formattaMedia(d.media)}</b>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm">
              Domande: {r.finale.map((f) => `${f.testo}: ${f.totale}`).join(" · ")}
            </p>
            <label className="mt-6 flex items-center gap-2 text-sm">
              <Switch checked={mostra} onCheckedChange={setMostra} aria-label="Mostra autore" />{" "}
              Mostra autore (nomi sulle schede e di chi manca)
            </label>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {ordinaSchede(schede).map((x, k) => (
                <article key={x.id} className="rounded-xl border p-3 text-sm">
                  <p className="font-bold">
                    Scheda {k + 1}
                    {mostra && ` · ${autori.data?.get(x.id)?.real_author_name ?? "…"}`}
                  </p>
                  {mostra && (
                    <NoteAlunno
                      note={noteCorso.data}
                      nome={autori.data?.get(x.id)?.real_author_name}
                    />
                  )}
                  <p>{x.answers.join(" ")}</p>
                  {Object.entries(x.reasons).map(([q, m]) => (
                    <p key={q} className="break-words text-muted-foreground">
                      Domanda {q}: {m}
                    </p>
                  ))}
                  <Button size="sm" variant="ghost" onClick={() => void rifai(x.id)}>
                    Cancella e fai rifare
                  </Button>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
      <div className="hidden print:block">
        <style>{"@media print { @page { size: A4 portrait; margin: 0; } }"}</style>
        {bianca && foglioBianco ? (
          <SchedaBiancaGradimento i={info} foglio={foglioBianco} />
        ) : (
          <>
            <Sintesi i={info} schede={schede} />
            {conSchede && (
              <div className="break-before-page">
                <Schede i={info} schede={schede} />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
