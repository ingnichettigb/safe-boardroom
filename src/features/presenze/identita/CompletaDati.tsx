/** Telefono: chi non è in elenco completa i propri dati; il formatore li controlla. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbId } from "@/features/test/identita/db";
import { controllaCf } from "@/features/test/identita/cf";
import { normalizzaClasse } from "@/features/alunni/qualifiche/qualifiche";
import { dbPresenza } from "./db";
import { eraNonInElenco } from "./nonInElenco";

const CAMPI = [["last", "Cognome", "text"], ["first", "Nome", "text"], ["cls", "Classe o qualifica (es. 3A LI, DOC, ATA, AA, CS, AT, DSGA)", "text"], ["cf", "Codice fiscale", "text"], ["place", "Luogo di nascita", "text"], ["date", "Data di nascita", "date"]] as const;

export function CompletaDati({ sessionId, token }: { sessionId: string; token: string }) {
  const [f, setF] = useState({ last: "", first: "", cls: "", cf: "", place: "", date: "" });
  const [messaggio, setMessaggio] = useState("");
  const [avvisato, setAvvisato] = useState("");
  const [busy, setBusy] = useState(false);
  const inviati = useQuery({
    queryKey: ["presenze-identita", sessionId, token],
    enabled: eraNonInElenco(sessionId),
    queryFn: async () => {
      const { data, error } = await dbId().rpc("test_identified", { _session_id: sessionId, _participant_token: token });
      if (error) throw error;
      return data;
    },
  });
  if (inviati.data === true) return <p className="mt-6 text-center font-semibold">Dati inviati: il formatore li controllerà.</p>;
  if (inviati.data !== false) return null;

  const invia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.values(f).some((v) => !v.trim())) return setMessaggio("Compila tutti i campi.");
    const cf = f.cf.replace(/\s/g, "").toUpperCase();
    if (cf.length !== 16) return setMessaggio("Il codice fiscale deve avere 16 caratteri.");
    const nota = controllaCf(cf, f.last, f.first, f.date).join("; ");
    if (nota && avvisato !== JSON.stringify(f)) {
      setAvvisato(JSON.stringify(f));
      return setMessaggio(`Controlla: ${nota}. Se i dati sono giusti, premi di nuovo.`);
    }
    setBusy(true);
    const { error } = await dbPresenza().rpc("identify_presence", { _session_id: sessionId, _participant_token: token, _last: f.last, _first: f.first, _class: normalizzaClasse(f.cls), _cf: cf, _place: f.place, _date: f.date, _note: nota });
    setBusy(false);
    if (error) return setMessaggio("Invio non riuscito: riprova o avvisa il formatore.");
    void inviati.refetch();
  };

  return (
    <form onSubmit={(e) => void invia(e)} className="mt-6 space-y-3 rounded-md border-2 border-primary p-4">
      <h2 className="font-bold">Completa i tuoi dati</h2>
      {CAMPI.map(([k, label, type]) => (
        <label key={k} className="block text-sm font-medium">{label}
          <Input type={type} className="mt-1 h-12 text-base" maxLength={k === "cf" ? 16 : k === "cls" ? 30 : 80} value={f[k]} onChange={(e) => { setF((x) => ({ ...x, [k]: e.target.value })); setMessaggio(""); }} />
        </label>
      ))}
      {messaggio && <p role="alert" className="font-semibold text-destructive">{messaggio}</p>}
      <Button type="submit" size="lg" className="h-14 w-full text-lg" disabled={busy}>Invia i dati</Button>
      <p className="text-xs text-muted-foreground">I dati servono per il registro e l'attestato e li vede solo il formatore.</p>
    </form>
  );
}
