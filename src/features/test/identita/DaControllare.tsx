/* ==========================================================================
 * Titolo:         DaControllare.tsx
 * Revisione:      02
 * Data revisione: 23/12/2026 (aggiornamento accesso al test)
 * Percorso:       src/features/test/identita/DaControllare.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Regia: sblocco, associazione, correzione e telefoni collegati.
 * Modifiche:      Ricerca in anagrafica con nomi simili, Associa, Libera telefono.
 * ========================================================================== */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbAccesso, useDaControllare, type Identita, type Persona } from "./db";

const CAMPI: [keyof Persona, string][] = [["last_name", "Cognome"], ["first_name", "Nome"], ["class_name", "Classe o qualifica"], ["fiscal_code", "Codice fiscale"], ["birth_date", "Data di nascita"], ["birth_place", "Luogo di nascita"]];
type Alunno = Persona & { id: string; school_year: string };

const norm = (t: string) => t.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "");
const coppie = (t: string) => new Set(Array.from({ length: Math.max(t.length - 1, 0) }, (_, i) => t.slice(i, i + 2)));
function somiglianza(scritto: string, a: Alunno) {
  const x = coppie(norm(scritto));
  return Math.max(...[a.last_name + a.first_name, a.first_name + a.last_name].map((n) => {
    const y = coppie(norm(n));
    return (2 * [...x].filter((c) => y.has(c)).length) / (x.size + y.size || 1);
  }));
}

async function libera(x: Identita, domanda: string) {
  if (!window.confirm(domanda)) return false;
  const { error } = await dbAccesso().from("test_identities").delete().eq("session_id", x.session_id).eq("participant_token", x.participant_token);
  if (error) toast.error("Operazione non riuscita.");
  return !error;
}

export function DaControllare({ sessionId }: { sessionId: string }) {
  const q = useDaControllare(sessionId);
  const n = q.data?.length ?? 0;
  const prima = useRef(0);
  useEffect(() => {
    if (n > prima.current) toast.warning(`Alunni da controllare: ${n}`, { duration: 15000 });
    prima.current = n;
  }, [n]);
  const alunni = useQuery({
    queryKey: ["anagrafica-accesso", sessionId, n],
    queryFn: async () => {
      const { data, error } = await dbAccesso().from("students").select("*").order("school_year", { ascending: false }).limit(5000);
      if (error) throw error;
      const righe = data as Alunno[];
      return righe.filter((a) => a.school_year === righe[0]?.school_year);
    },
  });
  const collegati = useQuery({
    queryKey: ["telefoni-collegati", sessionId],
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await dbAccesso().from("test_identities").select("*").eq("session_id", sessionId).in("status", ["ok", "conferma"]).order("last_name");
      if (error) throw error;
      return data as Identita[];
    },
  });

  return (
    <>
      {n > 0 && (
        <section className="max-w-3xl rounded-xl border-2 border-warning p-4">
          <h2 className="font-bold text-warning">Da controllare ({n})</h2>
          {q.data!.map((x) => <Scheda key={x.participant_token} x={x} alunni={alunni.data ?? []} onFatto={() => void q.refetch()} />)}
        </section>
      )}
      {!!collegati.data?.length && (
        <details className="max-w-3xl">
          <summary className="cursor-pointer font-semibold">Telefoni collegati ({collegati.data.length})</summary>
          {collegati.data.map((x) => (
            <p key={x.participant_token} className="mt-2 flex items-center gap-3">
              <span className="flex-1">{x.last_name} {x.first_name}{x.status === "conferma" && " · attende conferma"}</span>
              <Button size="sm" variant="outline" onClick={() => void libera(x, `Liberare la posizione di ${x.last_name} ${x.first_name}?`).then(() => collegati.refetch())}>Libera</Button>
            </p>
          ))}
        </details>
      )}
    </>
  );
}

const daRiga = (x: Persona | Identita): Persona => ({ last_name: x.last_name, first_name: x.first_name, class_name: x.class_name, fiscal_code: x.fiscal_code, birth_date: x.birth_date ?? "", birth_place: x.birth_place ?? "" });

function Scheda({ x, alunni, onFatto }: { x: Identita; alunni: Alunno[]; onFatto: () => void }) {
  const scritto = `${x.last_name} ${x.first_name}`;
  const [p, setP] = useState(() => daRiga(x));
  const [scelto, setScelto] = useState<string | null>(x.student_id);
  const [cerca, setCerca] = useState("");
  const elenco = cerca
    ? alunni.filter((a) => norm(a.last_name + a.first_name).includes(norm(cerca))).slice(0, 8)
    : [...alunni].sort((a, b) => somiglianza(scritto, b) - somiglianza(scritto, a)).slice(0, 5);

  const accetta = async () => {
    const { error } = await dbAccesso().rpc("associate_identity", {
      _session_id: x.session_id, _participant_token: x.participant_token, _student: scelto,
      _last: p.last_name, _first: p.first_name, _class: p.class_name, _cf: p.fiscal_code.toUpperCase(), _place: p.birth_place, _date: p.birth_date || null,
    });
    if (error)
      toast.error(error.message.includes("CF") ? "Codice fiscale non valido." : error.message.includes("LINKED") ? "Già collegato a un altro telefono: liberalo prima." : "Non salvato: compila tutti i campi.");
    else toast.success("Salvato.");
    onFatto();
  };

  return (
    <div className="mt-3 border-t pt-3">
      <p className="text-sm font-semibold">Ha scritto: {scritto} · {x.note}</p>
      <Input className="mt-2" placeholder="Cerca in anagrafica" value={cerca} onChange={(e) => setCerca(e.target.value)} />
      <div className="mt-2 flex flex-wrap gap-2">
        {elenco.map((a) => (
          <Button key={a.id} size="sm" variant={scelto === a.id ? "default" : "secondary"} onClick={() => { setScelto(a.id); setP(daRiga(a)); }}>
            {a.last_name} {a.first_name} ({a.class_name})
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => { setScelto(null); setP(daRiga(x)); }}>Nuovo alunno</Button>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {CAMPI.map(([k, label]) => (
          <label key={k} className="text-xs">{label}
            <Input type={k === "birth_date" ? "date" : "text"} value={p[k]} onChange={(e) => setP((v) => ({ ...v, [k]: e.target.value }))} />
          </label>
        ))}
      </div>
      <Button className="mt-2" size="sm" onClick={() => void accetta()}>{scelto ? "Associa e sblocca" : "Aggiungi e sblocca"}</Button>
      <Button className="ml-2 mt-2" size="sm" variant="outline" onClick={() => void libera(x, "Rifiutare? L’alunno dovrà riscrivere il nome.").then(onFatto)}>Rifiuta</Button>
    </div>
  );
}
