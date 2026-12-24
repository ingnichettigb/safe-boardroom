/* ==========================================================================
 * Titolo:         SchedaAlunno.tsx
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/alunni/SchedaAlunno.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Luogo e data obbligatori; valori proposti per un nuovo alunno.
 * ========================================================================== */
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Alunno } from "./dati";
import { validaScheda, type ErroriScheda, type SchedaForm } from "./scheda";

export function SchedaAlunno({ alunno, anno, classi, iniziali, onClose, onSalvato }: { /** Valori proposti per un nuovo alunno. */ iniziali?: Partial<SchedaForm>; alunno: Alunno | null; anno: string; classi: readonly string[]; onClose: () => void; onSalvato: (anno: string) => void }) {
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

  const salva = async () => {
    const v = validaScheda(f, { nascitaObbligatoria: true });
    if (!v.ok) { setErrori(v.errori); return; }
    setBusy(true);
    const dati = { school_year: v.anno, ...v.riga, school: alunno?.school ?? null };
    const { error } = alunno
      ? await supabase.from("students").update(dati).eq("id", alunno.id)
      : await supabase.from("students").insert(dati);
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "Esiste già un alunno con questo codice fiscale in quest'anno scolastico." : "Salvataggio non riuscito: riprova.");
      return;
    }
    toast.success(alunno ? "Scheda aggiornata." : "Alunno aggiunto.");
    onSalvato(v.anno);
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
