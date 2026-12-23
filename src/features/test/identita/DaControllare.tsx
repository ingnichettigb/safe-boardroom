/** Regia: dati da controllare, modificare e accettare. */
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbId, useDaControllare, type Identita, type Persona } from "./db";

const CAMPI: [keyof Persona, string][] = [["last_name", "Cognome"], ["first_name", "Nome"], ["class_name", "Classe o qualifica"], ["fiscal_code", "Codice fiscale"], ["birth_date", "Data di nascita"], ["birth_place", "Luogo di nascita"]];

export function DaControllare({ sessionId }: { sessionId: string }) {
  const q = useDaControllare(sessionId);
  const n = q.data?.length ?? 0;
  const prima = useRef(0);
  useEffect(() => {
    if (n > prima.current) toast.warning(`Dati da controllare: ${n}`, { duration: 15000 });
    prima.current = n;
  }, [n]);
  if (!n) return null;
  return (
    <section className="max-w-3xl rounded-xl border-2 border-warning p-4">
      <h2 className="font-bold text-warning">Da controllare ({n})</h2>
      {q.data!.map((x) => <Scheda key={x.participant_token} x={x} onFatto={() => void q.refetch()} />)}
    </section>
  );
}

function Scheda({ x, onFatto }: { x: Identita; onFatto: () => void }) {
  const [p, setP] = useState<Persona>({ last_name: x.last_name, first_name: x.first_name, class_name: x.class_name, fiscal_code: x.fiscal_code, birth_date: x.birth_date ?? "", birth_place: x.birth_place });
  const accetta = async () => {
    const { error } = await dbId().rpc("accept_identity", {
      _session_id: x.session_id, _participant_token: x.participant_token,
      _last: p.last_name, _first: p.first_name, _class: p.class_name, _cf: p.fiscal_code.toUpperCase(), _place: p.birth_place, _date: (p.birth_date || null) as string, // senza data si invia null: i tipi generati non lo prevedono
    });
    if (error) toast.error(error.message.includes("CF") ? "Codice fiscale non valido." : "Non salvato: controlla i dati.");
    else toast.success(x.student_id ? "Dati accettati." : "Accettato e aggiunto in anagrafica.");
    onFatto();
  };
  const rifiuta = async () => {
    if (!window.confirm("Rifiutare questi dati? Non saranno aggiunti in anagrafica; la presenza resta.")) return;
    const { error } = await dbId().from("test_identities").delete().eq("session_id", x.session_id).eq("participant_token", x.participant_token);
    if (error) toast.error("Non rifiutato: riprova."); else onFatto();
  };
  return (
    <div className="mt-3 border-t pt-3">
      <p className="text-sm font-semibold">{x.note || "Non presente in anagrafica"}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {CAMPI.map(([k, label]) => (
          <label key={k} className="text-xs">
            {label}
            <Input type={k === "birth_date" ? "date" : "text"} value={p[k]} onChange={(e) => setP((v) => ({ ...v, [k]: e.target.value }))} />
          </label>
        ))}
      </div>
      <Button className="mt-2" size="sm" onClick={() => void accetta()}>Accetta</Button>
      <Button className="ml-2 mt-2" size="sm" variant="outline" onClick={() => void rifiuta()}>Rifiuta</Button>
    </div>
  );
}
