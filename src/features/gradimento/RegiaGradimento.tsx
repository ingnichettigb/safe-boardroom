/**
 * File:        RegiaGradimento.tsx
 * Percorso:    src/features/gradimento/RegiaGradimento.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Pagina del formatore: apertura, QR, contatore, chi manca, risultati, autore, stampa.
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { useRoom } from "@/features/presenze/use-presenze";
import { seatLabel } from "@/features/presenze/aula";
import { classCourseLabel } from "@/lib/safeboard";
import { db } from "./db";
import { useAutori, useGradimento } from "./use-gradimento";
import { formattaMedia, ordinaSchede, riepilogo } from "./domande";
import { Schede, Sintesi } from "./pagine";

export function RegiaGradimento({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const session = useSessionByCode(code);
  const s = session.data;
  const owner = !!user && s?.owner_id === user.id;
  const id = owner ? s?.id : undefined;
  const qc = useQueryClient();
  const g = useGradimento(id);
  const room = useRoom(id);
  // Spento a ogni apertura: il nome non compare mai per caso.
  const [mostra, setMostra] = useState(false);
  const autori = useAutori(id, mostra);
  const [conSchede, setConSchede] = useState(false);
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
  const primaSeduta = s.course_kind === "specifico" && s.sitting !== 2;
  const fatte = new Set(schede.map((x) => x.participant_token));
  const mancano = presenti.filter((p) => !fatte.has(p.participant_token));
  const r = riepilogo(schede);
  const info = {
    code: s.code,
    classe: classCourseLabel(s),
    data: new Date(s.created_at).toLocaleDateString("it-IT"),
    presenti: presenti.length,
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
    setConSchede(schedeSi);
    setTimeout(() => window.print(), 100);
  };

  return (
    <>
      <main className="min-h-screen bg-background px-6 py-4 print:hidden">
        <header className="flex flex-wrap items-center gap-4 border-b pb-4">
          <Logo />
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          <h1 className="text-xl font-bold">Gradimento</h1>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button disabled={primaSeduta && !aperto} onClick={() => void apriChiudi(!aperto)}>
              {aperto ? "Chiudi gradimento" : "Apri gradimento"}
            </Button>
            <Button variant="outline" disabled={!schede.length} onClick={() => stampa(false)}>
              Stampa solo sintesi
            </Button>
            <Button variant="outline" disabled={!schede.length} onClick={() => stampa(true)}>
              Stampa sintesi e schede
            </Button>
          </div>
        </header>
        {primaSeduta && (
          <p className="mt-3 font-semibold text-warning">
            Corso Specifico: il gradimento si apre nella seconda seduta.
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
              <div className="inline-block rounded-2xl bg-paper p-4">
                <QRCodeSVG value={`${origin}/gradimento/${s.code}`} size={300} level="M" />
              </div>
            )}
            <p className="mt-3 text-3xl font-bold">
              {presenti.length - mancano.length} / {presenti.length}
            </p>
            <p className="text-sm text-muted-foreground">presenti che hanno compilato</p>
            <h2 className="mt-4 font-semibold">Mancano ({mancano.length})</h2>
            <ul className="text-sm">
              {mancano.map((p) => (
                <li key={p.seat_id}>
                  {p.student_name} · {seatLabel(p.seat_id)}
                </li>
              ))}
            </ul>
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
              Mostra autore
            </label>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {ordinaSchede(schede).map((x, k) => (
                <article key={x.id} className="rounded-xl border p-3 text-sm">
                  <p className="font-bold">
                    Scheda {k + 1}
                    {mostra && ` · ${autori.data?.get(x.id)?.real_author_name ?? "…"}`}
                  </p>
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
        <Sintesi i={info} schede={schede} />
        {conSchede && (
          <div className="break-before-page">
            <Schede i={info} schede={schede} />
          </div>
        )}
      </div>
    </>
  );
}
