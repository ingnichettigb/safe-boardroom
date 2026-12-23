/** Telefono: cognome, nome, classe; i dati completi solo se la persona non è in anagrafica. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { controllaCf } from "./cf";
import { dbId, type Persona } from "./db";

const VUOTA: Persona = { last_name: "", first_name: "", class_name: "", fiscal_code: "", birth_place: "", birth_date: "" };

export function ModuloIdentita({ sessionId, token, onFatto }: { sessionId: string; token: string; onFatto: () => void }) {
  const [p, setP] = useState(VUOTA);
  const [completo, setCompleto] = useState(false);
  const [messaggio, setMessaggio] = useState("");
  const [avvisato, setAvvisato] = useState("");
  const [busy, setBusy] = useState(false);

  const campo = (k: keyof Persona, label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <label className="mt-3 block text-sm font-medium">
      {label}
      <Input className="mt-1 h-12 text-base" value={p[k]} maxLength={80} {...extra}
        onChange={(e) => { setP((x) => ({ ...x, [k]: k === "fiscal_code" ? e.target.value.toUpperCase().replace(/\s/g, "") : e.target.value })); setMessaggio(""); }} />
    </label>
  );

  const invia = async () => {
    if (!p.last_name.trim() || !p.first_name.trim() || !p.class_name.trim()) return setMessaggio("Compila cognome, nome e classe.");
    let note = "";
    if (completo) {
      if (!p.fiscal_code || !p.birth_date || !p.birth_place.trim()) return setMessaggio("Compila tutti i campi.");
      if (p.fiscal_code.length !== 16) return setMessaggio("Il codice fiscale deve avere 16 caratteri.");
      note = controllaCf(p.fiscal_code, p.last_name, p.first_name, p.birth_date).join("; ");
      const firma = JSON.stringify(p);
      if (note && avvisato !== firma) {
        setAvvisato(firma);
        return setMessaggio(`Controlla: ${note}. Se i dati sono giusti, premi di nuovo.`);
      }
    }
    setBusy(true);
    const { data, error } = await dbId().rpc("identify_test", {
      _session_id: sessionId, _participant_token: token,
      _last: p.last_name, _first: p.first_name, _class: p.class_name,
      _cf: completo ? p.fiscal_code : "", _place: completo ? p.birth_place : "", _date: (completo ? p.birth_date : null) as string, _note: note, // senza dati completi la data è null
    });
    setBusy(false);
    if (error) return setMessaggio("Invio non riuscito: riprova o avvisa il formatore.");
    if (data === "non_trovato") {
      setCompleto(true);
      return setMessaggio("Non ti trovo in elenco. Controlla di non aver scambiato cognome e nome, poi completa i dati.");
    }
    if (data === "da_controllare") window.alert("Dati registrati. Il formatore li controllerà: puoi fare il test.");
    onFatto();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">I tuoi dati per l’attestato</h1>
      {campo("last_name", "COGNOME", { autoComplete: "family-name" })}
      {campo("first_name", "NOME", { autoComplete: "given-name" })}
      {campo("class_name", "Classe o qualifica (es. 3A LI, doc, A027, AA, CS)", { maxLength: 30 })}
      {completo && (
        <>
          {campo("fiscal_code", "Codice fiscale", { maxLength: 16, autoCapitalize: "characters" })}
          {campo("birth_date", "Data di nascita", { type: "date" })}
          {campo("birth_place", "Luogo di nascita (comune e provincia, o Stato estero)")}
        </>
      )}
      {messaggio && <p role="alert" className="mt-4 font-semibold text-destructive">{messaggio}</p>}
      <Button size="lg" className="mt-5 h-14 w-full text-lg" disabled={busy} onClick={() => void invia()}>Continua</Button>
      <p className="mt-3 text-xs text-muted-foreground">I dati servono per il registro e l’attestato del corso e li vede solo il formatore.</p>
    </div>
  );
}
