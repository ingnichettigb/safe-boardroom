/**
 * File:        ImportaAlunni.tsx
 * Percorso:    src/features/alunni/ImportaAlunni.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Finestra "Carica Excel alunni": legge il file (.xls/.xlsx), mostra l'anteprima, chiede l'anno scolastico se manca e importa nel database riservato.
 */
import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ANNO_RE, annoDaNomeFile, annoPredefinito, normalizzaAnno } from "./anagrafica";
import { aBlocchi, leggiTabella, perClasse, type Lettura } from "./importa";

type Letto = Extract<Lettura, { ok: true }> & { nomeFile: string; annoSuggerito: string; annoDalFile: boolean };

/** Legge il primo foglio che contiene le colonne Cognome, Nome e Codice fiscale. La libreria Excel si carica solo ora. */
async function leggiFile(file: File): Promise<Letto | string> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  let primoErrore = "Il file non contiene fogli.";
  for (const nome of wb.SheetNames) {
    const ws = wb.Sheets[nome];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "" });
    const r = leggiTabella(rows);
    if (r.ok) {
      const dalNome = annoDaNomeFile(file.name);
      return { ...r, nomeFile: file.name, annoSuggerito: r.annoNelFile ?? dalNome ?? annoPredefinito(), annoDalFile: r.annoNelFile !== null };
    }
    if (nome === wb.SheetNames[0]) primoErrore = r.messaggio;
  }
  return primoErrore;
}

export function ImportaAlunni({ open, onOpenChange, onImportato }: { open: boolean; onOpenChange: (o: boolean) => void; onImportato?: (anno: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [leggendo, setLeggendo] = useState(false);
  const [errore, setErrore] = useState("");
  const [letto, setLetto] = useState<Letto | null>(null);
  const [anno, setAnno] = useState("");
  const [invio, setInvio] = useState(false);
  const [sostituisci, setSostituisci] = useState(false);

  const chiudi = (o: boolean) => {
    if (invio) return;
    if (!o) { setLetto(null); setErrore(""); setAnno(""); setSostituisci(false); }
    onOpenChange(o);
  };

  const scegli = async (file: File | undefined) => {
    if (!file) return;
    setLeggendo(true);
    setErrore("");
    setLetto(null);
    try {
      const r = await leggiFile(file);
      if (typeof r === "string") setErrore(r);
      else { setLetto(r); setAnno(r.annoSuggerito); }
    } catch {
      setErrore("Impossibile leggere il file: è un Excel (.xls o .xlsx) valido?");
    } finally {
      setLeggendo(false);
      if (input.current) input.current.value = "";
    }
  };

  const annoOk = normalizzaAnno(anno);
  const importa = async () => {
    if (!letto || !annoOk || !ANNO_RE.test(annoOk)) return;
    setInvio(true);
    let inseriti = 0;
    let aggiornati = 0;
    try {
      for (const blocco of aBlocchi(letto.alunni)) {
        const { data, error } = await supabase.rpc("import_students", { _school_year: annoOk, _rows: blocco as unknown as Json });
        if (error) throw error;
        inseriti += data?.[0]?.inserted ?? 0;
        aggiornati += data?.[0]?.updated ?? 0;
      }
      let rimossi = 0;
      if (sostituisci) {
        // Prima si importa, poi si tolgono gli alunni dell'anno che non sono nel file: se l'importazione fallisce non si perde nulla.
        const nelFile = new Set(letto.alunni.map((a) => a.fiscal_code));
        const attuali = await supabase.from("students").select("id, fiscal_code").eq("school_year", annoOk).limit(1000);
        if (attuali.error) throw attuali.error;
        const daTogliere = attuali.data.filter((r) => !nelFile.has(r.fiscal_code)).map((r) => r.id);
        for (const gruppo of aBlocchi(daTogliere, 100)) {
          const { error } = await supabase.from("students").delete().in("id", gruppo);
          if (error) throw error;
        }
        rimossi = daTogliere.length;
      }
      toast.success(`Alunni ${annoOk}: ${inseriti} nuovi, ${aggiornati} aggiornati${sostituisci ? `, ${rimossi} eliminati` : ""}.`);
      onImportato?.(annoOk);
      setInvio(false);
      chiudi(false);
    } catch (e) {
      setInvio(false);
      const m = e instanceof Error ? e.message : "";
      toast.error(m.includes("TOO_MANY_ROWS") ? "Troppi alunni in un solo invio." : `Importazione non riuscita${inseriti ? ` (già importati ${inseriti + aggiornati})` : ""}: riprova.`);
    }
  };

  const classi = letto ? perClasse(letto.alunni) : [];
  return (
    <Dialog open={open} onOpenChange={chiudi}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Carica Excel alunni</DialogTitle>
          <DialogDescription>Colonne lette: Cognome, Nome, Classe, Codice fiscale, Luogo e Data di nascita (Sesso e Scuola se presenti). I dati restano riservati al tuo account.</DialogDescription>
        </DialogHeader>

        <input ref={input} type="file" accept=".xls,.xlsx" className="sr-only" aria-label="File Excel degli alunni" onChange={(e) => { void scegli(e.target.files?.[0]); }} />
        {!letto && (
          <div className="py-2">
            <Button onClick={() => input.current?.click()} disabled={leggendo}>
              {leggendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Scegli il file Excel
            </Button>
            {errore && <p role="alert" className="mt-3 text-sm text-destructive">{errore}</p>}
          </div>
        )}

        {letto && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">File: <span className="font-medium text-foreground">{letto.nomeFile}</span> · {letto.alunni.length} alunni validi su {letto.righeLette} righe</p>

            <div className="space-y-2">
              <Label htmlFor="anno-scolastico">Anno scolastico</Label>
              <Input id="anno-scolastico" className="max-w-40" value={anno} maxLength={9} placeholder="2026/2027" onChange={(e) => setAnno(e.target.value)} aria-invalid={!annoOk} />
              {!annoOk ? (
                <p role="alert" className="text-xs text-destructive">Scrivi l'anno scolastico, per esempio 2026/2027.</p>
              ) : letto.annoDalFile ? (
                <p className="text-xs text-muted-foreground">Letto dal file.</p>
              ) : (
                <p className="flex items-start gap-1 text-xs text-amber-600 dark:text-amber-400"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Il file non indica l'anno scolastico: controlla che sia giusto, perché ogni anno le classi cambiano nome.</p>
              )}
            </div>

            <div>
              <p className="mb-1 text-sm font-medium">Classi trovate: {classi.length}</p>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-sm sm:grid-cols-3">
                {classi.map((c) => <li key={c.classe} className="flex justify-between border-b border-dashed py-0.5"><span>{c.classe}</span><span className="text-muted-foreground">{c.n}</span></li>)}
              </ul>
            </div>

            {letto.doppioni > 0 && <p className="text-sm text-muted-foreground">{letto.doppioni} codici fiscali ripetuti nel file: tengo l'ultima riga di ciascuno.</p>}
            {letto.errori.length > 0 && (
              <div role="alert" className="rounded-lg border border-destructive/50 p-3 text-sm">
                <p className="font-medium text-destructive">{letto.errori.length} righe saltate (correggile nel file e ricarica):</p>
                <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5 text-xs text-muted-foreground">
                  {letto.errori.slice(0, 50).map((e) => <li key={e.riga}>riga {e.riga}: {e.motivo}</li>)}
                </ul>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Se un alunno è già presente (stesso codice fiscale e stesso anno), i suoi dati vengono aggiornati, non duplicati.</p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={sostituisci} onChange={(e) => setSostituisci(e.target.checked)} />
              <span>Dopo l'importazione elimina gli alunni del {annoOk ?? "quest'anno"} che non sono nel file (per esempio chi ha cambiato scuola).</span>
            </label>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => chiudi(false)} disabled={invio}>Annulla</Button>
          {letto && <Button variant="outline" onClick={() => setLetto(null)} disabled={invio}>Cambia file</Button>}
          {letto && (
            <Button onClick={() => { void importa(); }} disabled={invio || !annoOk || letto.alunni.length === 0}>
              {invio && <Loader2 className="h-4 w-4 animate-spin" />} Importa {letto.alunni.length} alunni{annoOk ? ` nel ${annoOk}` : ""}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
