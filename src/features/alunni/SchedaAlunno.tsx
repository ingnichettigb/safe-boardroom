/* ==========================================================================
 * Titolo:         SchedaAlunno.tsx
 * Revisione:      03
 * Data revisione: 26/12/2026
 * Percorso:       src/features/alunni/SchedaAlunno.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo alunno: ricerca per nome simile in tutte le classi.
 * ========================================================================== */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Alunno } from "./dati";
import { nomeCompleto } from "./anagrafica";
import { cercaSimili } from "./cerca";
import { leggiTutti } from "./lettura/leggiTutti";
import { validaScheda, type ErroriScheda, type SchedaForm } from "./scheda";

export function SchedaAlunno({ alunno, anno, classi, iniziali, onClose, onSalvato }: { /** Valori proposti per un nuovo alunno. */ iniziali?: Partial<SchedaForm>; alunno: Alunno | null; anno: string; classi: readonly string[]; onClose: () => void; onSalvato: (anno: string, salvato: { nome: string; scelto: boolean }) => void }) {
  // Il componente viene montato solo quando la finestra è aperta (key = id dell'alunno o "nuovo").
  const [f, setF] = useState<SchedaForm>({
    school_year: alunno?.school_year ?? anno,
    class_name: alunno?.class_name ?? iniziali?.class_name ?? "",
    last_name: alunno?.last_name ?? iniziali?.last_name ?? "",
    first_name: alunno?.first_name ?? iniziali?.first_name ?? "",
    fiscal_code: alunno?.fiscal_code ?? iniziali?.fiscal_code ?? "",
    birth_place: alunno?.birth_place ?? "",
    birth_date: alunno?.birth_date ?? "",
    sex: alunno?.sex === "M" || alunno?.sex === "F" ? alunno.sex : "",
  });
  const [errori, setErrori] = useState<ErroriScheda>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<SchedaForm>) => { setF((x) => ({ ...x, ...p })); setErrori({}); };
  // Nuovo alunno: prima si cerca tra le schede di tutte le classi e di tutti gli anni.
  const [scelto, setScelto] = useState<Alunno | null>(null);
  const tutti = useQuery({ queryKey: ["alunni-ricerca"], enabled: !alunno, staleTime: 0, queryFn: () => leggiTutti() });
  const simili = alunno || scelto ? [] : cercaSimili(tutti.data ?? [], f.last_name, f.first_name, f.school_year.trim());
  const cercabile = `${f.last_name}${f.first_name}`.replace(/\s/g, "").length >= 3;
  const scegli = (a: Alunno) => {
    setScelto(a);
    set({
      last_name: a.last_name,
      first_name: a.first_name,
      // Scheda di un anno precedente: resta la classe di adesso.
      class_name: a.school_year === f.school_year.trim() || !f.class_name.trim() ? a.class_name : f.class_name,
      fiscal_code: a.fiscal_code,
      birth_place: a.birth_place ?? "",
      birth_date: a.birth_date ?? "",
      sex: a.sex === "M" || a.sex === "F" ? a.sex : "",
    });
  };
  const annullaScelta = () => { setScelto(null); set({ fiscal_code: "", birth_place: "", birth_date: "", sex: "" }); };

  const salva = async () => {
    const v = validaScheda(f, { nascitaObbligatoria: true });
    if (!v.ok) { setErrori(v.errori); return; }
    setBusy(true);
    const dati = { school_year: v.anno, ...v.riga, school: alunno?.school ?? scelto?.school ?? null };
    // Scheda scelta dello stesso anno: si aggiorna quella; di un anno precedente: se ne crea una nuova.
    const esistente = alunno ?? (scelto?.school_year === v.anno ? scelto : null);
    const { error } = esistente
      ? await supabase.from("students").update(dati).eq("id", esistente.id)
      : await supabase.from("students").insert(dati);
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "Esiste già un alunno con questo codice fiscale in quest'anno scolastico." : "Salvataggio non riuscito: riprova.");
      return;
    }
    toast.success(esistente ? "Scheda aggiornata." : "Alunno aggiunto.");
    onSalvato(v.anno, { nome: nomeCompleto(v.riga), scelto: !!scelto });
  };

  const campo = (id: keyof SchedaForm, label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1">
      <Label htmlFor={`sc-${id}`}>{label}</Label>
      <Input id={`sc-${id}`} value={f[id]} aria-invalid={!!errori[id]} onChange={(e) => set({ [id]: e.target.value } as Partial<SchedaForm>)} {...extra} />
      {errori[id] && <p role="alert" className="text-xs text-destructive">{errori[id]}</p>}
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{alunno ? "Modifica alunno" : "Aggiungi alunno"}</DialogTitle>
          <DialogDescription>Cognome, nome, classe, codice fiscale, luogo e data di nascita sono obbligatori.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void salva(); }}>
          {campo("last_name", "Cognome", { maxLength: 80, autoFocus: true })}
          {campo("first_name", "Nome", { maxLength: 80 })}
          {!alunno && cercabile && (
            <div className="rounded-md border p-2 text-sm sm:col-span-2" aria-live="polite">
              {scelto ? (
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span>Scheda scelta dall’anagrafica ({scelto.class_name}, {scelto.school_year}). Controlla e premi Salva.</span>
                  <Button type="button" size="sm" variant="ghost" onClick={annullaScelta}>Cambia</Button>
                </p>
              ) : tutti.isPending ? (
                <p className="text-muted-foreground">Cerco in anagrafica…</p>
              ) : tutti.isError ? (
                <p role="alert" className="text-destructive">Ricerca non riuscita: riprova prima di inserire a mano.</p>
              ) : simili.length ? (
                <>
                  <p className="font-semibold">Trovati in anagrafica: scegli quello giusto</p>
                  <ul className="max-h-40 overflow-y-auto">
                    {simili.map((a) => (
                      <li key={a.id}>
                        <button type="button" className="w-full rounded px-2 py-1 text-left hover:bg-muted" onClick={() => scegli(a)}>
                          <b>{nomeCompleto(a)}</b> · {a.class_name} · {a.school_year}
                          {a.birth_date ? ` · ${a.birth_date.split("-").reverse().join("/")}` : ""}
                          <span className="block font-mono text-xs text-muted-foreground">{a.fiscal_code}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Non ho trovato nessuno con questo nome: inserisci a mano tutti i dati.</p>
              )}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="sc-class_name">Classe</Label>
            <Input id="sc-class_name" list="sc-classi" value={f.class_name} maxLength={30} aria-invalid={!!errori.class_name} onChange={(e) => set({ class_name: e.target.value })} />
            <datalist id="sc-classi">{classi.map((c) => <option key={c} value={c} />)}</datalist>
            {errori.class_name && <p role="alert" className="text-xs text-destructive">{errori.class_name}</p>}
          </div>
          {campo("school_year", "Anno scolastico", { maxLength: 9, placeholder: "2026/2027" })}
          {campo("fiscal_code", "Codice fiscale", { maxLength: 16, className: "font-mono uppercase", autoComplete: "off" })}
          <div className="space-y-1">
            <Label htmlFor="sc-sex">Sesso</Label>
            <select id="sc-sex" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={f.sex} onChange={(e) => set({ sex: e.target.value as SchedaForm["sex"] })}>
              <option value="">—</option><option value="F">F</option><option value="M">M</option>
            </select>
          </div>
          {campo("birth_place", "Nato a", { maxLength: 80 })}
          {campo("birth_date", "Il (data di nascita)", { type: "date" })}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Annulla</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Salva</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
