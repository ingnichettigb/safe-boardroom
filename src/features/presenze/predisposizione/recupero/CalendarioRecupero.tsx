/* ==========================================================================
 * Titolo:         CalendarioRecupero.tsx
 * Revisione:      01
 * Data revisione: 29/12/2026
 * Percorso:       src/features/presenze/predisposizione/recupero/CalendarioRecupero.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Calendario mensile a fianco dell'email assenti.
 * ========================================================================== */
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { costruisciIncontri, giornoRoma, type Incontro } from "@/features/agenda/agenda";
import { CalendarioMensile } from "@/features/agenda/CalendarioMensile";
import { useAgenda } from "@/features/agenda/use-agenda";
import {
  cambiaData,
  corsiDiRecupero,
  descrizione,
  scritto,
  type SessioneRecupero,
} from "./recupero";

type Props = {
  sessione: SessioneRecupero & { owner_id: string };
  testo: string;
  onTesto: (testo: string) => void;
};

export function CalendarioRecupero({ sessione, testo, onTesto }: Props) {
  const lettura = useAgenda(sessione.owner_id);
  const oggi = giornoRoma(new Date());
  const corsi = lettura.data
    ? corsiDiRecupero(
        costruisciIncontri(lettura.data, lettura.data.flatMap((s) => s.arrivi), oggi),
        sessione,
        oggi,
      )
    : [];
  const [meseScelto, setMese] = useState("");
  const [giorno, setGiorno] = useState("");
  // Si apre sul mese del primo corso utile.
  const mese = meseScelto || (corsi[0]?.data ?? oggi).slice(0, 7);

  const cambia = (i: Incontro) => {
    const nuovo = cambiaData(testo, i);
    if (nuovo === null) toast.error("Ci sono già due date: togline una prima.");
    else onTesto(nuovo);
  };
  const scegliGiorno = (g: string) => {
    setGiorno(g);
    const suoi = corsi.filter((i) => i.data === g);
    // Un solo corso nel giorno: un clic lo scrive o lo toglie.
    if (suoi.length === 1) cambia(suoi[0]!);
  };

  if (lettura.isPending) return <p className="text-sm text-muted-foreground">Carico l'agenda…</p>;
  if (lettura.isError)
    return (
      <div role="alert" className="space-y-2 text-sm">
        <p className="text-destructive">Agenda non caricata: controlla la connessione.</p>
        <Button type="button" variant="outline" onClick={() => void lettura.refetch()}>
          Riprova
        </Button>
      </div>
    );
  return (
    <section className="min-w-0 space-y-3" aria-label="Agenda per il recupero">
      <p className="text-sm text-muted-foreground">
        {corsi.length
          ? "Clicca un corso per scrivere la data nell'email; un secondo clic la toglie."
          : "Nessun corso futuro adatto: inserisci la data prevista di un corso dello stesso tipo."}
      </p>
      <CalendarioMensile
        mese={mese}
        incontri={corsi}
        oggi={oggi}
        scelto={giorno}
        onMese={(m) => {
          setMese(m);
          setGiorno("");
        }}
        onScelto={scegliGiorno}
      />
      {corsi
        .filter((i) => i.data === giorno)
        .map((i) => (
          <Button
            key={i.chiave}
            type="button"
            variant={scritto(testo, i) ? "default" : "outline"}
            aria-pressed={scritto(testo, i)}
            className="h-auto w-full justify-start whitespace-normal text-left"
            onClick={() => cambia(i)}
          >
            {descrizione(i)}
          </Button>
        ))}
    </section>
  );
}
