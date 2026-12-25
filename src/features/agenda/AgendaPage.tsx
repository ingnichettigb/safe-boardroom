/* ==========================================================================
 * Titolo:         AgendaPage.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/agenda/AgendaPage.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 2): elenco degli incontri con avvisi e azioni.
 * ========================================================================== */
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, TriangleAlert } from "lucide-react";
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

  return (
    <main className="min-h-screen bg-background">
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
                  <Scheda key={i.chiave} i={i} onSvolto={() => setDaSegnare(i)} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {daSegnare && (
        <SegnaSvolto
          i={daSegnare}
          userId={userId}
          oggi={oggi}
          onChiudi={() => setDaSegnare(null)}
        />
      )}
    </main>
  );
}

function Scheda({ i, onSvolto }: { i: Incontro; onSvolto: () => void }) {
  const s = i.sessione;
  const perDate = s ?? i.prima;
  const corso =
    etichettaCorso({ course_kind: i.riferimento.course_kind ?? null, sitting: i.seduta }) ||
    (i.sedute > 1 ? `Seduta ${i.seduta}` : "");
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
