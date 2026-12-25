/* ==========================================================================
 * Titolo:         AgendaPage.tsx
 * Revisione:      04
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/AgendaPage.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 2): elenco degli incontri con avvisi e azioni.
 *                 02: calendario mensile, esportazione .ics, Google Calendar e stampa.
 *                 03: «Invita il corso» per email.
 *                 04: inviti da aggiornare o annullare.
 * ========================================================================== */
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Download,
  Mail,
  MailX,
  Printer,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatePreviste } from "@/features/date-previste/dialogo/DatePreviste";
import { dataIt } from "@/features/date-previste/testo/testo";
import { etichettaCorso } from "@/features/registro/sedute";
import { creaSeduta } from "@/features/registro/use-sedute";
import {
  costruisciIncontri,
  dataProposta,
  giornoRoma,
  GRUPPI,
  nomeIncontro,
  type Incontro,
} from "./agenda";
import { CalendarioMensile } from "./CalendarioMensile";
import { esportabile, linkGoogle, nomeMese, scaricaIcs, settimaneDelMese } from "./calendario";
import { CambiaInvito } from "./inviti/CambiaInvito";
import { useRegistroInviti } from "./inviti/db";
import { InvitaCorso } from "./inviti/InvitaCorso";
import { invitiSpediti, nomeInvito, type InvitoSpedito } from "./inviti/stato";
import { useAgenda } from "./use-agenda";

export function AgendaPage() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background" />;
  if (!user)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div>
          <p className="text-lg">Accesso richiesto.</p>
          <Link to="/" className="mt-4 inline-block text-primary underline">
            Vai alla regia
          </Link>
        </div>
      </main>
    );
  return <Elenco userId={user.id} />;
}

function Elenco({ userId }: { userId: string }) {
  const lettura = useAgenda(userId);
  const oggi = giornoRoma(new Date());
  const incontri = useMemo(
    () =>
      lettura.data
        ? costruisciIncontri(
            lettura.data,
            lettura.data.flatMap((s) => s.arrivi),
            oggi,
          )
        : [],
    [lettura.data, oggi],
  );
  const [daSegnare, setDaSegnare] = useState<Incontro | null>(null);
  const [daInvitare, setDaInvitare] = useState<string | null>(null);
  const registro = useRegistroInviti();
  const inviti = lettura.data ? invitiSpediti(registro.data ?? [], incontri, oggi) : [];
  const daSistemare = inviti.filter((v) => v.stato !== "ok");
  const [cambio, setCambio] = useState<{
    invito: InvitoSpedito;
    azione: "aggiorna" | "annulla";
  } | null>(null);
  const invitoDi = (i: Incontro) =>
    i.stato === "cestino"
      ? undefined
      : inviti.find((v) => v.corsoId === i.corsoId && v.seduta === i.seduta);
  const [vista, setVista] = useState<"elenco" | "calendario">("elenco");
  const [mese, setMese] = useState(() => oggi.slice(0, 7));
  const [giorno, setGiorno] = useState(oggi);
  const prossimi = incontri.filter((i) => i.gruppo === "prossimi" && esportabile(i));
  const delGiorno = incontri.filter((i) => i.data === giorno);
  const cambiaMese = (m: string) => {
    setMese(m);
    setGiorno(m === oggi.slice(0, 7) ? oggi : `${m}-01`);
  };

  return (
    <>
      <main className="min-h-screen bg-background print:hidden">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b px-6 py-4 sm:flex sm:justify-between">
          <Logo />
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4" /> Sessioni
            </Link>
          </Button>
        </header>
        <div className="mx-auto max-w-3xl px-6 py-10">
          <h1 className="text-3xl font-bold">Agenda</h1>
          {lettura.isPending && <p className="mt-6 text-muted-foreground">Carico gli incontri…</p>}
          {lettura.isError && (
            <div role="alert" className="mt-6 space-y-3">
              <p className="text-destructive">Agenda non caricata: controlla la connessione.</p>
              <Button variant="outline" onClick={() => void lettura.refetch()}>
                Riprova
              </Button>
            </div>
          )}
          {lettura.data && incontri.length === 0 && (
            <p className="mt-6 text-muted-foreground">
              Nessun incontro: crea una sessione dalla pagina principale.
            </p>
          )}
          {daSistemare.length > 0 && (
            <section
              className="mt-6 rounded-xl border-2 border-warning p-4"
              aria-labelledby="inviti"
            >
              <h2 id="inviti" className="font-bold text-warning">
                Inviti da sistemare ({daSistemare.length})
              </h2>
              <ul className="mt-3 space-y-3 text-sm">
                {daSistemare.map((v) => (
                  <li key={v.chiave} className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1">
                      {nomeInvito(v)}: da {v.stato === "aggiornare" ? "aggiornare" : "annullare"}
                    </span>
                    <Button
                      size="sm"
                      onClick={() =>
                        setCambio({
                          invito: v,
                          azione: v.stato === "aggiornare" ? "aggiorna" : "annulla",
                        })
                      }
                    >
                      {v.stato === "aggiornare" ? "Aggiorna invito" : "Annulla invito"}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {lettura.data && incontri.length > 0 && (
            <>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {(["elenco", "calendario"] as const).map((v) => (
                  <Button
                    key={v}
                    size="sm"
                    variant={vista === v ? "default" : "outline"}
                    aria-pressed={vista === v}
                    onClick={() => setVista(v)}
                  >
                    {v === "elenco" ? "Elenco" : "Calendario"}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  className="sm:ml-auto"
                  disabled={!prossimi.length}
                  onClick={() => scaricaIcs(prossimi, "safeboard-prossimi")}
                >
                  <Download className="h-4 w-4" /> Esporta prossimi (.ics)
                </Button>
                <Button size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" /> Stampa
                </Button>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Copia: se cambi la data, il calendario esterno non si aggiorna da solo.
              </p>
            </>
          )}
          {vista === "calendario" && lettura.data && incontri.length > 0 ? (
            <div className="mt-8">
              <CalendarioMensile
                mese={mese}
                incontri={incontri}
                oggi={oggi}
                scelto={giorno}
                onMese={cambiaMese}
                onScelto={setGiorno}
              />
              <section className="mt-8" aria-live="polite">
                <h3 className="text-lg font-bold">Il {dataIt(giorno)}</h3>
                {delGiorno.length === 0 && (
                  <p className="mt-2 text-muted-foreground">Nessun incontro in questo giorno.</p>
                )}
                <ul className="mt-4 space-y-3">
                  {delGiorno.map((i) => (
                    <Scheda
                      key={i.chiave}
                      i={i}
                      onSvolto={() => setDaSegnare(i)}
                      onInvita={() => setDaInvitare(i.corsoId)}
                      invito={invitoDi(i)}
                      onCambia={(invito, azione) => setCambio({ invito, azione })}
                    />
                  ))}
                </ul>
              </section>
            </div>
          ) : (
            <>
              {GRUPPI.map((g) => {
                const righe = incontri.filter((i) => i.gruppo === g.id);
                if (!righe.length) return null;
                return (
                  <section key={g.id} className="mt-10" aria-labelledby={`gruppo-${g.id}`}>
                    <h2 id={`gruppo-${g.id}`} className="text-xl font-bold">
                      {g.titolo} <span className="text-muted-foreground">({righe.length})</span>
                    </h2>
                    <ul className="mt-4 space-y-3">
                      {righe.map((i) => (
                        <Scheda
                          key={i.chiave}
                          i={i}
                          onSvolto={() => setDaSegnare(i)}
                          onInvita={() => setDaInvitare(i.corsoId)}
                          invito={invitoDi(i)}
                          onCambia={(invito, azione) => setCambio({ invito, azione })}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </>
          )}
        </div>
        {daInvitare && (
          <InvitaCorso
            incontri={incontri.filter((i) => i.corsoId === daInvitare)}
            onChiudi={() => setDaInvitare(null)}
          />
        )}
        {cambio && (
          <CambiaInvito
            invito={cambio.invito}
            azione={cambio.azione}
            onChiudi={() => setCambio(null)}
          />
        )}
        {daSegnare && (
          <SegnaSvolto
            i={daSegnare}
            userId={userId}
            oggi={oggi}
            onChiudi={() => setDaSegnare(null)}
          />
        )}
      </main>
      <Stampa incontri={incontri} mese={vista === "calendario" ? mese : null} />
    </>
  );
}

/** Foglio di stampa: l'elenco per gruppi, oppure il mese scelto. Senza pulsanti né navigazione. */
function Stampa({ incontri, mese }: { incontri: readonly Incontro[]; mese: string | null }) {
  const delMese = mese ? incontri.filter((i) => i.data.startsWith(mese)) : [];
  const blocchi = mese
    ? [{ id: "mese", titolo: "Incontri del mese", righe: [...delMese].sort(perData) }]
    : GRUPPI.map((g) => ({ ...g, righe: incontri.filter((i) => i.gruppo === g.id) })).filter(
        (g) => g.righe.length,
      );
  return (
    <section className="hidden min-h-screen bg-paper p-6 text-sm text-note-ink print:block">
      <h1 className="text-2xl font-bold capitalize">Agenda{mese ? ` · ${nomeMese(mese)}` : ""}</h1>
      {mese && (
        <table className="mt-4 w-full table-fixed border-collapse">
          <tbody>
            {settimaneDelMese(mese).map((settimana, k) => (
              <tr key={k} className="break-inside-avoid">
                {settimana.map((g, n) => (
                  <td key={n} className="h-16 border border-note-ink p-1 align-top text-xs">
                    {g && <strong>{Number(g.slice(8))}</strong>}
                    {delMese
                      .filter((i) => i.data === g)
                      .map((i) => (
                        <div key={i.chiave} className="break-words">
                          {i.dalle} {nomeIncontro(i)}
                        </div>
                      ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {blocchi.map((b) => (
        <div key={b.id} className="mt-5">
          <h2 className="text-lg font-bold">{b.titolo}</h2>
          {b.righe.length === 0 && <p>Nessun incontro.</p>}
          <ul>
            {b.righe.map((i) => (
              <li key={i.chiave} className="break-inside-avoid border-b border-note-ink py-1">
                <strong>{dataIt(i.data) || "Data da decidere"}</strong>
                {[
                  i.dalle && i.alle ? `${i.dalle}–${i.alle}` : "",
                  nomeIncontro(i),
                  etichettaCorso({
                    course_kind: i.riferimento.course_kind ?? null,
                    sitting: i.seduta,
                  }),
                  i.aula,
                  i.stato === "cestino" ? "seduta nel cestino" : "",
                ]
                  .filter(Boolean)
                  .map((x) => ` · ${x}`)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const perData = (a: Incontro, b: Incontro) =>
  `${a.data} ${a.dalle}`.localeCompare(`${b.data} ${b.dalle}`);

function Scheda({
  i,
  onSvolto,
  onInvita,
  invito,
  onCambia,
}: {
  i: Incontro;
  onSvolto: () => void;
  onInvita: () => void;
  invito: InvitoSpedito | undefined;
  onCambia: (invito: InvitoSpedito, azione: "aggiorna" | "annulla") => void;
}) {
  const s = i.sessione;
  const perDate = s ?? i.prima;
  const corso =
    etichettaCorso({ course_kind: i.riferimento.course_kind ?? null, sitting: i.seduta }) ||
    (i.sedute > 1 ? `Seduta ${i.seduta}` : "");
  const google = linkGoogle(i);
  const quando = [
    dataIt(i.data) || "Data da decidere",
    i.dalle && i.alle ? `${i.dalle}–${i.alle}` : "",
    i.aula,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li
      className={`rounded-xl border bg-card px-5 py-4 ${i.stato === "creata" ? "" : "border-dashed"}`}
    >
      <p className="font-display text-lg font-bold">{nomeIncontro(i)}</p>
      <p className="text-sm text-muted-foreground">
        {[corso, i.riferimento.title, s?.code].filter(Boolean).join(" · ")}
      </p>
      <p className="mt-1 text-sm font-semibold text-primary">{quando}</p>
      {i.stato === "cestino" && (
        <p className="mt-2 text-sm font-semibold text-muted-foreground">Seduta nel cestino</p>
      )}
      <ul className="mt-2 space-y-1 text-sm">
        {invito?.stato === "aggiornare" && <Avviso>Invito da aggiornare</Avviso>}
        {invito?.stato === "annullare" && <Avviso>Invito da annullare</Avviso>}
        {i.stato === "non-creata" && <Avviso>Seduta non ancora creata</Avviso>}
        {i.daVerificare && (
          <Avviso>Da verificare: ci sono presenze ma la data prevista è futura</Avviso>
        )}
        {i.mancanti.length > 0 && <Avviso>Manca: {i.mancanti.join(", ")}</Avviso>}
        {i.sovrapposizioni.map((x, k) => (
          <Avviso key={k} forte={x.stessaAula}>
            Si sovrappone a {x.con}
            {x.stessaAula ? " nella stessa aula" : ""}
          </Avviso>
        ))}
      </ul>
      {i.stato !== "cestino" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {perDate && <DatePreviste s={perDate} />}
          {i.gruppo !== "svolti" && (s || i.prima) && (
            <Button variant="outline" size="sm" onClick={onSvolto}>
              <Check className="h-4 w-4" /> Segna svolto
            </Button>
          )}
          {s && (
            <Button size="sm" asChild>
              <Link to="/regia/$code" params={{ code: s.code }}>
                Apri Regia
              </Link>
            </Button>
          )}
          {s && (
            <Button variant="outline" size="sm" asChild>
              <Link to="/registro/$code" params={{ code: s.code }}>
                Apri Registro
              </Link>
            </Button>
          )}
          {i.gruppo === "prossimi" && (
            <Button variant="outline" size="sm" onClick={onInvita}>
              <Mail className="h-4 w-4" /> Invita il corso
            </Button>
          )}
          {invito?.stato === "aggiornare" && (
            <Button size="sm" onClick={() => onCambia(invito, "aggiorna")}>
              <Mail className="h-4 w-4" /> Aggiorna invito
            </Button>
          )}
          {invito && (
            <Button variant="outline" size="sm" onClick={() => onCambia(invito, "annulla")}>
              <MailX className="h-4 w-4" /> Annulla invito
            </Button>
          )}
          {esportabile(i) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => scaricaIcs([i], `safeboard-${i.data}`)}
            >
              <Download className="h-4 w-4" /> .ics
            </Button>
          )}
          {google && (
            <Button variant="outline" size="sm" asChild>
              <a href={google} target="_blank" rel="noopener noreferrer">
                <CalendarPlus className="h-4 w-4" /> Aggiungi a Google Calendar
              </a>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Avviso({ children, forte = false }: { children: React.ReactNode; forte?: boolean }) {
  return (
    <li
      className={`flex items-start gap-1.5 ${forte ? "font-semibold text-destructive" : "text-warning"}`}
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> <span>{children}</span>
    </li>
  );
}

function SegnaSvolto({
  i,
  userId,
  oggi,
  onChiudi,
}: {
  i: Incontro;
  userId: string;
  oggi: string;
  onChiudi: () => void;
}) {
  const qc = useQueryClient();
  const [data, setData] = useState(() => dataProposta(i.data, oggi));
  const [attesa, setAttesa] = useState(false);

  const conferma = async () => {
    if (!data || data > oggi) {
      toast.error("Scegli una data di oggi o passata.");
      return;
    }
    setAttesa(true);
    try {
      let filtro: { colonna: "id" | "code"; valore: string };
      if (i.sessione) filtro = { colonna: "id", valore: i.sessione.id };
      else {
        const prima = i.prima!;
        // La seduta potrebbe essere stata creata nel frattempo (altra scheda o tentativo precedente).
        const { data: esiste, error } = await supabase
          .from("sessions")
          .select("id, deleted_at")
          .eq("first_session_id", prima.id)
          .eq("sitting", i.seduta)
          .limit(1);
        if (error) throw error;
        if (esiste[0]?.deleted_at) {
          toast.error("Questa seduta è nel cestino: ripristinala prima.");
          return;
        }
        filtro = esiste[0]
          ? { colonna: "id", valore: esiste[0].id }
          : { colonna: "code", valore: await creaSeduta(prima, userId, i.seduta) };
      }
      const { data: righe, error } = await supabase
        .from("sessions")
        .update({ held_date: data })
        .eq(filtro.colonna, filtro.valore)
        .select("id");
      if (error || !righe.length) throw error ?? new Error("Sessione non aggiornata");
      toast.success(`Segnato svolto il ${dataIt(data)}.`);
      onChiudi();
    } catch {
      toast.error("Non salvato: riprova.");
    } finally {
      // Anche dopo un errore: la seduta può essere già stata creata.
      await qc.invalidateQueries({
        predicate: (q) =>
          ["my-sessions", "session", "sedute-collegate"].includes(String(q.queryKey[0])),
      });
      setAttesa(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !attesa) onChiudi();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Segna svolto · {nomeIncontro(i)}</DialogTitle>
          <DialogDescription>
            {i.sessione
              ? "Conferma il giorno in cui si è svolto."
              : `La ${i.seduta}ª seduta non esiste ancora: confermando viene creata e segnata come svolta.`}
          </DialogDescription>
        </DialogHeader>
        <label className="text-sm font-medium">
          Svolto il
          <Input
            type="date"
            className="mt-1"
            max={oggi}
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </label>
        <Button disabled={attesa} onClick={() => void conferma()}>
          {i.sessione ? "Conferma" : "Crea e segna svolto"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
