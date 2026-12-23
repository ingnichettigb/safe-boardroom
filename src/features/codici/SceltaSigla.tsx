/** File: src/features/codici/SceltaSigla.tsx | 23/12/2026 | Scelta della sigla, nuove sigle, ultimo numero S, codici usati. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { annoPredefinito } from "@/features/alunni/anagrafica";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { CorsoKind } from "@/features/registro/corsi";

type Sigla = { code: string; name: string; kind: CorsoKind | null; last_edition: number };
type Edizione = { code: string; edition: number; full_code: string; class_name: string | null; school_year: string | null };
// Da togliere quando Lovable rigenera i tipi con le due nuove tabelle.
const db = () => supabase as unknown as SupabaseClient;
const campo = "h-9 w-full rounded-md border bg-background px-3 text-sm";

export function SceltaSigla({ kind, value, onChange }: { kind: CorsoKind | null; value: string; onChange: (v: string) => void }) {
  const [nuova, setNuova] = useState({ code: "", name: "" });
  const sigle = useQuery({ queryKey: ["course-types"], retry: false, queryFn: async () => {
    const { data, error } = await db().from("course_types").select("code, name, kind, last_edition").order("code");
    if (error) throw error;
    return data as Sigla[];
  } });
  const usati = useQuery({ queryKey: ["course-editions", sigle.dataUpdatedAt], enabled: !!sigle.data, queryFn: async () => {
    const { data, error } = await db().from("course_editions").select("code, edition, full_code, class_name, school_year").order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return data as Edizione[];
  } });
  // Finché lo script SQL non è stato eseguito resta il campo libero.
  if (!sigle.data) return <Input aria-label="Codice corso" placeholder="Codice corso" value={value} onChange={(e) => onChange(e.target.value)} maxLength={40} required />;
  const scelta = sigle.data.find((s) => s.code === value && s.kind === kind);
  const aa = annoPredefinito().slice(2, 4);

  const aggiungi = async () => {
    const code = nuova.code.trim().toUpperCase();
    const { error } = await db().from("course_types").insert({ code, name: nuova.name.trim(), kind });
    if (error || !nuova.name.trim()) { toast.error("Sigla non aggiunta: da 3 a 12 lettere o numeri, con descrizione, non già in elenco."); return; }
    setNuova({ code: "", name: "" }); onChange(code); void sigle.refetch();
  };
  const correggi = async (s: Sigla, testo: string) => {
    const n = Number(testo);
    if (!Number.isInteger(n) || n === s.last_edition) return;
    const { error } = await db().from("course_types").update({ last_edition: n }).eq("code", s.code);
    if (error) toast.error("Numero non valido o già assegnato.");
    void sigle.refetch();
  };

  return (
    <div className="space-y-2 sm:col-span-2">
      <select aria-label="Sigla del corso" className={campo} value={scelta?.code ?? ""} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Sigla del corso (scegli prima il tipo)</option>
        {kind && sigle.data.filter((s) => s.kind === kind).map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}
      </select>
      {scelta && <p className="text-sm">Sarà assegnato <b>{aa}_{scelta.code}_S{scelta.last_edition + 1}</b></p>}
      <details className="text-sm">
        <summary className="cursor-pointer">Gestisci sigle e codici usati</summary>
        <div className="mt-2 flex gap-2">
          <Input aria-label="Nuova sigla" placeholder="Sigla" value={nuova.code} onChange={(e) => setNuova({ ...nuova, code: e.target.value })} />
          <Input aria-label="Descrizione" placeholder="Descrizione" value={nuova.name} onChange={(e) => setNuova({ ...nuova, name: e.target.value })} />
          <Button type="button" variant="outline" disabled={!kind} onClick={() => { void aggiungi(); }}>Aggiungi</Button>
        </div>
        <p className="mt-3 font-medium">Ultimo numero S già usato</p>
        {sigle.data.map((s) => (
          <label key={`${s.code}-${s.last_edition}`} className="mt-1 flex items-center justify-between gap-2">
            {s.code}
            <input type="number" min={0} className={`${campo} max-w-24`} defaultValue={s.last_edition} onBlur={(e) => { void correggi(s, e.target.value); }} />
          </label>
        ))}
        <p className="mt-3 font-medium">Codici assegnati</p>
        {usati.data?.map((u) => <p key={`${u.code}${u.edition}`}>{u.full_code} · {u.class_name} · {u.school_year}</p>)}
      </details>
    </div>
  );
}
