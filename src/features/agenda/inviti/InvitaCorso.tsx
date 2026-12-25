/* ==========================================================================
 * Titolo:         InvitaCorso.tsx
 * Revisione:      02
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/inviti/InvitaCorso.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): anteprima, rubrica e conferma dell'invio.
 *                 02: aggiorna il registro dopo l'invio.
 * ========================================================================== */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Send, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { dataIt } from "@/features/date-previste/testo/testo";
import { MAX_DESTINATARI, nuovoContatto, type EsitoInviti } from "@/lib/email-inviti";
import { nomeIncontro, type Incontro } from "../agenda";
import { titoloEvento } from "../calendario";
import { CHIAVE_REGISTRO, CHIAVE_RUBRICA, spedisciInviti, useRubrica } from "./db";

/** incontri = tutte le sedute dello stesso corso. */
export function InvitaCorso({
  incontri,
  onChiudi,
}: {
  incontri: readonly Incontro[];
  onChiudi: () => void;
}) {
  const qc = useQueryClient();
  const rubrica = useRubrica();
  const [scelti, setScelti] = useState<string[]>([]);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [attesa, setAttesa] = useState(false);
  const [esito, setEsito] = useState<EsitoInviti | null>(null);
  const ordinati = [...incontri].sort((a, b) => a.seduta - b.seduta);
  const daInviare = ordinati.filter((i) => i.gruppo === "prossimi" && i.stato !== "cestino");
  const esclusi = ordinati.filter((i) => !daInviare.includes(i));
  const contatti = rubrica.data ?? [];
  const selezionati = scelti.filter((id) => contatti.some((c) => c.id === id));
  const totale = daInviare.length * selezionati.length;

  const aggiungi = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = nuovoContatto.safeParse({ name: nome, email });
    if (!c.success) return void toast.error("Scrivi nome e un indirizzo email valido.");
    const { data, error } = await supabase
      .from("invite_contacts")
      .insert(c.data)
      .select("id")
      .single();
    if (error)
      return void toast.error(
        error.code === "23505" ? "Questo indirizzo è già in rubrica." : "Contatto non salvato.",
      );
    setNome("");
    setEmail("");
    setScelti((x) => (x.length < MAX_DESTINATARI ? [...x, data.id] : x));
    await qc.invalidateQueries({ queryKey: CHIAVE_RUBRICA });
  };

  const elimina = async (id: string, chi: string) => {
    if (!window.confirm(`Togliere ${chi} dalla rubrica?`)) return;
    const { error } = await supabase.from("invite_contacts").delete().eq("id", id);
    if (error) return void toast.error("Contatto non eliminato.");
    await qc.invalidateQueries({ queryKey: CHIAVE_RUBRICA });
  };

  const invia = async () => {
    setAttesa(true);
    try {
      const r = await spedisciInviti({
        azione: "invita",
        corsoId: incontri[0]!.corsoId,
        contattiIds: selezionati,
      });
      setEsito(r);
      if (!r.errori.length) toast.success(`Inviti spediti: ${r.inviati}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invio non riuscito.");
    } finally {
      await qc.invalidateQueries({ queryKey: CHIAVE_REGISTRO });
      setAttesa(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !attesa && onChiudi()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invita il corso · {nomeIncontro(incontri[0]!)}</DialogTitle>
          <DialogDescription>
            Ogni destinatario riceve un'email per ogni seduta, con promemoria un giorno prima.
            Niente nomi di alunni.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-1 text-sm">
          {daInviare.map((i) => (
            <li key={i.chiave} className="font-semibold">
              {[titoloEvento(i), dataIt(i.data), i.dalle && `${i.dalle}–${i.alle}`, i.aula]
                .filter(Boolean)
                .join(" · ")}
            </li>
          ))}
          {esclusi.map((i) => (
            <li key={i.chiave} className="text-muted-foreground">
              Seduta {i.seduta}: non inviata (
              {i.stato === "cestino"
                ? "nel cestino"
                : !i.data
                  ? "senza data"
                  : "già svolta o passata"}
              )
            </li>
          ))}
        </ul>
        {rubrica.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Rubrica non disponibile: esegui inviti.sql in Lovable Cloud.
          </p>
        ) : (
          <>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Destinatari (al massimo 10)</legend>
              {rubrica.data && !contatti.length && (
                <p className="text-sm text-muted-foreground">
                  Rubrica vuota: aggiungi il primo contatto.
                </p>
              )}
              {contatti.map((c) => (
                <div key={c.id} className="flex items-center gap-2 text-sm">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={scelti.includes(c.id)}
                      disabled={!scelti.includes(c.id) && selezionati.length >= MAX_DESTINATARI}
                      onChange={(e) =>
                        setScelti((x) =>
                          e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id),
                        )
                      }
                    />
                    <span className="min-w-0 break-words">
                      {c.name} · {c.email}
                    </span>
                  </label>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Elimina ${c.name}`}
                    onClick={() => void elimina(c.id, c.name)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </fieldset>
            <form onSubmit={(e) => void aggiungi(e)} className="grid gap-2 sm:grid-cols-2">
              <Input
                aria-label="Nome del contatto"
                placeholder="Nome"
                maxLength={80}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              <Input
                aria-label="Email del contatto"
                placeholder="Email"
                type="email"
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" variant="outline" size="sm" className="sm:justify-self-start">
                <UserPlus className="h-4 w-4" /> Aggiungi in rubrica
              </Button>
            </form>
          </>
        )}
        {esito && (
          <div role="status" className="text-sm">
            <p className="font-semibold">Inviti spediti: {esito.inviati}</p>
            {esito.errori.map((x) => (
              <p key={x} className="text-destructive">
                {x}
              </p>
            ))}
          </div>
        )}
        <Button disabled={!totale || attesa || !!esito} onClick={() => void invia()}>
          <Send className="h-4 w-4" />
          {attesa ? "Invio in corso…" : `Conferma e invia ${totale} email`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
