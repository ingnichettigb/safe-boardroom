/* ==========================================================================
 * Titolo:         AppelloClassico.tsx
 * Revisione:      02
 * Data revisione: 27/12/2026
 * Percorso:       src/features/presenze/appello/AppelloClassico.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Chiamata classica: elenco a sinistra, aula a destra, senza telefoni.
 *                 02: icona delle note sui banchi.
 * ========================================================================== */
import { useState, type DragEvent, type ReactNode } from "react";
import { EyeOff, Plus, UserPlus, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AulaMap } from "../AulaMap";
import { seatLabel, type Occupant } from "../aula";
import type { Previsto } from "../predisposizione/calcolo";
import { Triangoli } from "../stato/Triangoli";
import { vociAppello, type Voce } from "./elenco";

type Come = "presente" | "assente";
type Props = {
  iscritti: readonly Previsto[];
  occupanti: readonly Occupant[];
  nascosti: readonly string[];
  aperte: boolean;
  onAperte: (v: boolean) => void;
  onPosa: (banco: string, persona: Previsto, come: Come) => Promise<void>;
  onSposta: (da: string, a: string) => Promise<void>;
  onStato: (posto: Occupant, come: Come) => void;
  onAssenza: (persona: Previsto, assente: boolean) => Promise<void>;
  onApri: (posto: Occupant) => void;
  onAggiungi: (banco: string) => void;
  onRiattiva: (banco: string) => void;
  onChiudi: () => void;
  conNota: (banco: string, contenuto: ReactNode) => ReactNode;
};

export function AppelloClassico(p: Props) {
  const { voci, aggiunti } = vociAppello(p.iscritti, p.occupanti);
  const [scelto, setScelto] = useState<string | null>(null);
  const [come, setCome] = useState<Come>("presente");
  const [spenti, setSpenti] = useState(false);
  const [busy, setBusy] = useState(false);
  const bySeat = new Map(p.occupanti.map((o) => [o.seat_id, o]));
  const daChiamare = voci.filter((v) => v.stato === "da-chiamare").length;

  /** `chi` è il codice fiscale dell'iscritto dall'elenco, oppure il banco di partenza. */
  const posa = async (chi: string, banco: string) => {
    if (busy) return;
    const voce = voci.find((v) => v.persona.fiscal_code === chi);
    const da = voce ? voce.posto?.seat_id : chi;
    if (da === banco) return setScelto(null);
    if (!da && bySeat.has(banco)) {
      toast.error("Banco occupato: scegline uno vuoto.");
      return;
    }
    setBusy(true);
    try {
      if (da) await p.onSposta(da, banco);
      else if (voce) await p.onPosa(banco, voce.persona, come);
      setScelto(null);
    } finally {
      setBusy(false);
    }
  };
  const trascina = (valore: string) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData("text/plain", valore);
      e.dataTransfer.effectAllowed = "move";
    },
  });
  const rilascio = (banco: string) => ({
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const chi = e.dataTransfer.getData("text/plain");
      if (chi) void posa(chi, banco);
    },
  });

  const riga = (v: Voce) => {
    const { persona, posto, stato } = v;
    const nome = `${persona.last_name} ${persona.first_name}`;
    const attivo = scelto === persona.fiscal_code;
    const dove = posto ? seatLabel(posto.seat_id) : "";
    const testoStato =
      stato === "presente" ? "Presente" : stato === "assente" ? "Assente" : "Da chiamare";
    return (
      <li key={persona.fiscal_code} className="flex items-stretch gap-1">
        <button
          type="button"
          {...trascina(persona.fiscal_code)}
          aria-pressed={attivo}
          onClick={() => setScelto(attivo ? null : persona.fiscal_code)}
          className={`min-w-0 flex-1 rounded-md border px-2 py-1 text-left ${attivo ? "border-primary ring-2 ring-primary" : "border-transparent"} ${stato === "da-chiamare" ? "bg-secondary font-bold" : "font-normal text-muted-foreground"}`}
        >
          <span className="block break-words text-sm uppercase">
            {nome} <span className="text-xs">{persona.class_name}</span>
          </span>
          <span className={`block text-xs ${stato === "assente" ? "text-destructive" : ""}`}>
            {testoStato}
            {dove && ` · ${dove}`}
          </span>
        </button>
        {!posto && (
          <Button
            size="sm"
            variant="ghost"
            aria-label={`${persona.absent ? "Annulla assenza" : "Segna assente"}: ${nome}`}
            title={persona.absent ? "Annulla assenza" : "Assente, senza banco"}
            onClick={() => void p.onAssenza(persona, !persona.absent)}
          >
            {persona.absent ? <X className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
          </Button>
        )}
      </li>
    );
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-bold">Chiamata classica</h2>
        <p className="text-sm" aria-live="polite">
          Da chiamare: <b>{daChiamare}</b>
        </p>
        <div className="flex" role="group" aria-label="Come segnare il nome che metti al banco">
          {(["presente", "assente"] as const).map((c) => (
            <Button
              key={c}
              size="sm"
              aria-pressed={come === c}
              variant={come === c ? "default" : "outline"}
              className={`rounded-none first:rounded-l-md last:rounded-r-md ${come === c ? (c === "presente" ? "bg-green-700 text-white hover:bg-green-800" : "bg-red-700 text-white hover:bg-red-800") : ""}`}
              onClick={() => setCome(c)}
            >
              {c === "presente" ? "Presente" : "Assente"}
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={spenti}
          onClick={() => setSpenti(!spenti)}
        >
          <Plus className="h-4 w-4" /> {spenti ? "Fine aggiunta banchi" : "Aggiungi un banco"}
        </Button>
        <Button size="sm" variant="secondary" className="ml-auto" onClick={p.onChiudi}>
          Chiudi appello
        </Button>
      </div>
      <label className="mb-4 flex items-start gap-2 text-sm">
        <Switch
          checked={p.aperte}
          onCheckedChange={p.onAperte}
          aria-label="Presenze aperte agli alunni"
        />
        <span>
          Presenze aperte agli alunni
          <span className="block text-xs text-muted-foreground">
            Serve solo a chi compila il gradimento senza aver fatto il test: scrive il nome e
            sceglie il banco.
          </span>
        </span>
      </label>
      <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="max-h-72 overflow-y-auto lg:max-h-[70vh]">
          <ul className="space-y-1">{voci.map(riga)}</ul>
          {aggiunti.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-semibold">Aggiunti: {aggiunti.length}</h3>
              <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                {aggiunti.map((o) => (
                  <li key={o.id}>
                    {o.student_name} {o.student_class} · {seatLabel(o.seat_id)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
        <div className="overflow-x-auto">
          <AulaMap
            className="min-w-[36rem]"
            renderSeat={(banco) => {
              const contenuto = () => {
              if (p.nascosti.includes(banco))
                return spenti ? (
                  <button
                    type="button"
                    aria-label={`Riattiva banco ${seatLabel(banco)}`}
                    onClick={() => p.onRiattiva(banco)}
                    className="grid min-h-20 w-full place-items-center rounded-md border-2 border-dashed text-muted-foreground opacity-60"
                  >
                    <EyeOff className="h-5 w-5" />
                  </button>
                ) : (
                  <div className="min-h-20" />
                );
              const o = bySeat.get(banco);
              if (!o)
                return (
                  <button
                    type="button"
                    {...rilascio(banco)}
                    aria-label={`${scelto ? "Metti qui" : "Aggiungi alunno"}: ${seatLabel(banco)}`}
                    onClick={() => (scelto ? void posa(scelto, banco) : p.onAggiungi(banco))}
                    className={`grid min-h-20 w-full place-items-center rounded-md border-2 border-dashed text-muted-foreground ${scelto ? "border-primary" : "border-border"}`}
                  >
                    <UserPlus className="h-5 w-5" aria-hidden="true" />
                  </button>
                );
              const stato = o.state ?? "presente";
              const colore =
                stato === "presente"
                  ? "border-success bg-success text-success-foreground"
                  : stato === "assente"
                    ? "border-red-600 bg-red-200 text-red-950"
                    : "border-sky-500 bg-sky-200 text-sky-950";
              return (
                <Triangoli
                  nome={o.student_name}
                  onPresente={() => p.onStato(o, "presente")}
                  onAssente={() => p.onStato(o, "assente")}
                >
                  <button
                    type="button"
                    {...trascina(banco)}
                    {...rilascio(banco)}
                    onClick={() => (scelto ? void posa(scelto, banco) : p.onApri(o))}
                    className={`flex h-full min-h-20 w-full flex-col rounded-md border-2 p-1.5 pt-4 text-left ${colore}`}
                  >
                    <span className="line-clamp-2 break-words text-xs font-semibold leading-tight">
                      {o.student_name}
                    </span>
                    <span className="text-[11px] leading-tight">{o.student_class}</span>
                    <span className="text-[11px] font-bold leading-tight">
                      {stato === "presente"
                        ? "Presente"
                        : stato === "assente"
                          ? "Assente"
                          : "In attesa"}
                    </span>
                    {o.note && (
                      <span className="line-clamp-2 break-words rounded bg-card px-1 text-[11px] leading-tight text-warning">
                        {o.note}
                      </span>
                    )}
                  </button>
                </Triangoli>
              );
              };
              return p.conNota(banco, contenuto());
            }}
          />
        </div>
      </div>
    </div>
  );
}
