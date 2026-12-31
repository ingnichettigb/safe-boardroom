/* ==========================================================================
 * Titolo:         RegiaTest.tsx
 * Revisione:      11
 * Data revisione: 30/12/2026
 * Percorso:       src/features/test/RegiaTest.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Pagina del formatore per il test.
 * Modifiche:      30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 *                 Elenco unico nell’ordine del Registro; test su carta inserito a mano.
 *                 Precedente: Pulsante «Stampa test in bianco».
 *                 Precedente: Pulsante «Vedi risultati»: punteggio ed esito in diretta, non superati in cima.
 *                 Precedente: Schermata a due colonne: consegnati e mancanti a sinistra, riepilogo
 *                 domande a destra; punteggi nascosti finché il riepilogo è spento.
 *                 Precedente: Gestione test apre il tipo di test attualmente proposto nel corso.
 *                 Precedente: Aggiornamento preposti nel selettore (25/12/2026).
 *                 Precedente: Pulsante e riquadro del QR di emergenza.
 * ========================================================================== */
/** Pagina del formatore: corso, apertura, mescola, timer, consegne, punteggi, stampa. */
import { stampaConNome } from "@/lib/stampa";
import { useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "@tanstack/react-router";
import { MonitorUp } from "lucide-react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { primaDellUltimaSeduta } from "@/features/registro/corsi";
import { seatLabel } from "@/features/presenze/aula";
import { apriSuSecondoSchermo } from "@/lib/secondo-schermo";
import { classCourseLabel, formatClock } from "@/lib/safeboard";
import { db, type Impostazioni } from "./db";
import { RiepilogoDomande } from "./RiepilogoDomande";
import { ImportaTest } from "./importa/ImportaTest";
import { ElencoTest } from "./ElencoTest";
import { useElenco } from "./use-elenco";
import { superato } from "./statistiche";
import { DaControllare } from "./identita/DaControllare";
import { dbAccesso } from "./identita/db";
import { TEST } from "./index";
import { NOME_CORSO, type Kind } from "./tipi";
import { Riepilogo, SchedaBianca, SchedeAlunni, useDomandeBianche } from "./stampa";
import { useRestante, useStato, useTest } from "./use-test";

export function RegiaTest({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const session = useSessionByCode(code);
  const s = session.data;
  const id = s && user && s.owner_id === user.id ? s.id : undefined;
  const g = useTest(id);
  const scarto = useStato(id, "00000000-0000-0000-0000-000000000000").data?.scarto;
  const restante = useRestante(g.data?.test?.timer_ends_at, scarto);
  const [minuti, setMinuti] = useState(30);
  const [stampa, setStampa] = useState({ riepilogo: true, schede: true, bianca: false });
  // Spento a ogni apertura della pagina, al cambio di test e quando il test si riapre.
  const [mostraKind, setMostraKind] = useState<Kind | null>(null);
  const [risultatiKind, setRisultatiKind] = useState<Kind | null>(null);
  const kind: Kind =
    g.data?.test?.kind ??
    (s?.course_kind && s.course_kind in TEST ? (s.course_kind as Kind) : "base");
  const aperto = g.data?.test?.is_open ?? false;
  const versione =
    (g.data?.test as { version_id?: number | null } | null | undefined)?.version_id ?? null;
  const bianche = useDomandeBianche(kind, aperto, versione, !!g.data);

  const voci = useElenco(
    s,
    !!id,
    g.data?.posti ?? [],
    (g.data?.schede ?? []).filter((x) => x.kind === kind),
  );
  const carta = useDomandeBianche(kind, aperto || !!versione, versione, !!g.data);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!s || !id)
    return (
      <p className="p-8">
        Accesso richiesto.{" "}
        <Link to="/" className="underline">
          Vai alla regia
        </Link>
      </p>
    );
  if (g.isError && !g.data)
    return <p className="p-8">Test non disponibile: esegui docs/sql/test.sql.</p>;
  if (!g.data) return <div className="min-h-screen bg-background" />;

  const { test, presenti } = g.data;
  const schede = g.data.schede.filter((x) => x.kind === kind);
  const fatte = new Set(schede.map((x) => x.participant_token));
  const mancano = presenti.filter((p) => !fatte.has(p.participant_token));
  const consegnati = presenti.length - mancano.length;
  const mostra = mostraKind === kind;
  const risultati = risultatiKind === kind;
  const bocciati = schede.filter((x) => !superato(x)).length;
  const info = `${s.code} · ${classCourseLabel(s) ?? ""} · ${new Date(s.created_at).toLocaleDateString("it-IT")}`;

  const salva = async (patch: Partial<Impostazioni>) => {
    const { error } = await db()
      .from("course_tests")
      .upsert({ session_id: id, kind, ...patch });
    if (error) toast.error("Operazione non riuscita");
    await g.refetch();
  };
  const apri = () => {
    const primaSeduta = primaDellUltimaSeduta(s);
    if (
      !aperto &&
      kind === s.course_kind &&
      primaSeduta &&
      !window.confirm("Il test è previsto nell’ultima seduta. Aprirlo ora?")
    )
      return;
    if (!aperto) {
      setMostraKind(null);
      setRisultatiKind(null);
    }
    void salva({ is_open: !aperto });
  };
  const timer = async (m: number | null) => {
    const { error } = await db().rpc("set_test_timer", {
      _session_id: id,
      // null azzera il timer: i tipi generati non lo prevedono, la funzione sì.
      _minutes: m as number,
    });
    if (error) toast.error("Timer non impostato");
    await g.refetch();
  };
  const riapri = async (rid: string, nome: string) => {
    if (!window.confirm(`Cancellare il test di ${nome}? Potrà rifarlo.`)) return;
    const { error } = await db().from("course_test_responses").delete().eq("id", rid);
    if (error) toast.error("Cancellazione non riuscita");
    await g.refetch();
  };
  const stampaOra = (riepilogo: boolean, schedeSi: boolean) => {
    flushSync(() => setStampa({ riepilogo, schede: schedeSi, bianca: false }));
    stampaConNome(`${s.code}_test`);
  };
  const stampaBianca = () => {
    flushSync(() => setStampa({ riepilogo: false, schede: false, bianca: true }));
    // Sui telefoni window.print() non aspetta: si torna alle stampe normali solo a stampa finita.
    window.addEventListener(
      "afterprint",
      () => setStampa({ riepilogo: true, schede: true, bianca: false }),
      { once: true },
    );
    stampaConNome(`${s.code}_test_bianco`);
  };
  const scaricaBianco = async () => {
    try {
      // Caricato solo quando serve: la Regia resta leggera.
      const { scaricaPdfBianco } = await import("./pdf-bianco");
      await scaricaPdfBianco(
        {
          kind,
          info,
          domande: bianche.data?.domande ?? [],
          versione: bianche.data?.versione ?? null,
        },
        `${s.code}_test_bianco`,
      );
    } catch {
      toast.error("PDF non creato: riprova");
    }
  };
  const qr = () => {
    if (!apriSuSecondoSchermo(`/test-qr/${s.code}`, `safeboard-test-qr-${s.code}`))
      toast.error("Consenti i popup per questo sito.");
  };

  const sos = (test as { emergency_code?: string | null } | null | undefined)?.emergency_code;
  const emergenza = async () => {
    const { error } = await dbAccesso()
      .from("course_tests")
      .upsert({ session_id: id, kind, emergency_code: sos ? null : crypto.randomUUID() });
    if (error) toast.error("Operazione non riuscita");
    await g.refetch();
  };

  return (
    <>
      <main className="min-h-screen space-y-5 bg-background px-6 py-4 print:hidden">
        <header className="flex flex-wrap items-center gap-4 border-b pb-4">
          <Logo />
          <h1 className="text-xl font-bold">Test · {s.code}</h1>
          <select
            aria-label="Test da proporre"
            className="rounded-md border bg-card p-2"
            value={kind}
            disabled={aperto}
            onChange={(e) => {
              const scelto = e.target.value as Kind;
              const inCorso: Kind =
                s.course_kind && s.course_kind in TEST ? (s.course_kind as Kind) : "base";
              if (
                scelto !== inCorso &&
                !window.confirm(
                  `Sei sicuro? Il corso in atto è «${NOME_CORSO[inCorso]}». Gli alunni riceveranno il test di «${NOME_CORSO[scelto]}».`,
                )
              )
                return;
              setMostraKind(null);
              setRisultatiKind(null);
              void salva({ kind: scelto, timer_ends_at: null });
            }}
          >
            {(
              [
                "base",
                "specifico",
                "specifico_4h",
                "evacuazione",
                "preposti",
                "aggiornamento_specifico",
                "aggiornamento_preposti",
                "integrazione",
              ] as const
            ).map((k) => (
              <option key={k} value={k}>
                {NOME_CORSO[k]}
              </option>
            ))}
          </select>
          <Button disabled={!TEST[kind].length} onClick={apri}>
            {aperto ? "Chiudi test" : "Apri test"}
          </Button>
          <Button variant="outline" asChild>
            <Link to="/gestione-test" search={{ kind }} target="_blank" rel="noopener">
              Gestione test
            </Link>
          </Button>
          <Button variant="outline" onClick={qr}>
            <MonitorUp className="h-4 w-4" /> Proietta QR
          </Button>
          <Button
            variant={sos ? "destructive" : "outline"}
            disabled={!aperto}
            onClick={() => void emergenza()}
          >
            {sos ? "Chiudi QR emergenza" : "QR emergenza"}
          </Button>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={test?.shuffle ?? false}
              disabled={aperto}
              onCheckedChange={(v) => void salva({ shuffle: v })}
            />
            Mescola domande e risposte
          </label>
        </header>
        {!TEST[kind].length && (
          <p className="font-semibold text-warning">Questo test non è ancora stato caricato.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="number"
            min={1}
            max={180}
            className="w-24"
            aria-label="Minuti"
            value={minuti}
            onChange={(e) => setMinuti(Number(e.target.value))}
          />
          <Button
            variant="secondary"
            disabled={!(minuti >= 1 && minuti <= 180)}
            onClick={() => void timer(minuti)}
          >
            Avvia timer
          </Button>
          <Button variant="ghost" disabled={restante === null} onClick={() => void timer(null)}>
            Togli timer
          </Button>
          {restante !== null && <b className="text-2xl tabular-nums">{formatClock(restante)}</b>}
        </div>
        {sos && (
          <div className="w-fit rounded-xl bg-paper p-4">
            <QRCodeSVG value={`${window.location.origin}/test/${s.code}?sos=${sos}`} size={240} />
          </div>
        )}
        <DaControllare sessionId={id} />
        <div className="grid items-start gap-8 lg:grid-cols-[360px_1fr]">
          <aside>
            <div className="rounded-xl border bg-card/60 p-4 text-center">
              <p className="text-3xl font-bold tracking-tight">
                {consegnati} / {presenti.length}
              </p>
              <p className="text-xs text-muted-foreground">presenti che hanno consegnato</p>
              <div className="mt-3 border-t pt-3">
                {!presenti.length ? (
                  <p className="text-sm">Nessun presente registrato.</p>
                ) : !mancano.length ? (
                  <p className="font-semibold text-success">✓ Hanno consegnato tutti</p>
                ) : (
                  <p className="text-xl font-bold text-warning">
                    Mancano {mancano.length} su {presenti.length}
                  </p>
                )}
              </div>
            </div>
          </aside>
          <section className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Button
                aria-pressed={risultati}
                onClick={() => setRisultatiKind(risultati ? null : kind)}
              >
                {risultati ? "Nascondi risultati" : "Vedi risultati"}
              </Button>
              <Button
                variant="secondary"
                aria-pressed={mostra}
                onClick={() => setMostraKind(mostra ? null : kind)}
              >
                {mostra ? "Nascondi riepilogo domande" : "Mostra riepilogo domande"}
              </Button>
            </div>
            {risultati && schede.length > 0 && (
              <p
                role="status"
                className={`font-semibold ${bocciati ? "text-destructive" : "text-success"}`}
              >
                {bocciati
                  ? `Non superato: ${bocciati} su ${schede.length} consegne.${aperto ? " Premi «Riapri» per farlo rifare." : " Per farlo rifare premi «Riapri» e poi «Apri test»."}`
                  : `✓ Tutte le ${schede.length} consegne superate`}
              </p>
            )}
            {mostra && <RiepilogoDomande kind={kind} schede={schede} />}
            {voci && (
              <ImportaTest
                sessionId={id}
                kind={kind}
                domande={carta.data?.domande ?? []}
                versione={carta.data?.versione ?? null}
                candidati={voci.flatMap((v) =>
                  v.posto && !v.scheda && v.stato !== "assente"
                    ? [{ nome: v.nome, token: v.posto.participant_token, cf: v.cf }]
                    : [],
                )}
                onFatto={g.refetch}
              />
            )}
            {voci ? (
              <ElencoTest
                voci={voci}
                sessionId={id}
                kind={kind}
                domande={carta.data?.domande ?? []}
                versione={carta.data?.versione ?? null}
                punteggi={mostra || risultati}
                esiti={risultati}
                riapri={(rid, nome) => void riapri(rid, nome)}
                aggiorna={g.refetch}
              />
            ) : (
              <p className="text-sm">Caricamento elenco del Registro…</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!bianche.data?.domande.length}
                onClick={stampaBianca}
              >
                Stampa test in bianco
              </Button>
              <Button
                variant="outline"
                disabled={!bianche.data?.domande.length}
                onClick={() => void scaricaBianco()}
              >
                Scarica PDF in bianco
              </Button>
              <Button
                variant="outline"
                disabled={!schede.length}
                onClick={() => stampaOra(true, false)}
              >
                Stampa riepilogo
              </Button>
              <Button
                variant="outline"
                disabled={!schede.length}
                onClick={() => stampaOra(false, true)}
              >
                Stampa schede alunni
              </Button>
              <Button
                variant="outline"
                disabled={!schede.length}
                onClick={() => stampaOra(true, true)}
              >
                Stampa tutto
              </Button>
            </div>
            {bianche.isError && (
              <p role="alert" className="text-sm text-destructive">
                Domande non lette: ricarica la pagina prima di stampare il test in bianco.
              </p>
            )}
          </section>
        </div>
      </main>
      <div className="hidden print:block">
        <style>{"@media print { @page { size: A4 portrait; margin: 0; } }"}</style>
        {stampa.riepilogo && <Riepilogo kind={kind} info={info} schede={schede} />}
        {stampa.bianca && (
          <SchedaBianca
            kind={kind}
            info={info}
            domande={bianche.data?.domande ?? []}
            versione={bianche.data?.versione ?? null}
          />
        )}
        {stampa.schede && <SchedeAlunni kind={kind} info={info} schede={schede} />}
      </div>
    </>
  );
}
