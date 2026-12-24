/**
 * File:        ImportaAlunni.tsx
 * Percorso:    src/features/alunni/ImportaAlunni.tsx
 * Ultima mod.: 24/12/2026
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
import { aBlocchi, leggiTabella, type AlunnoRiga, type ErroreRiga, type Lettura } from "./importa";
import { Anteprima } from "./anteprima/Anteprima";
import { leggiTutti } from "./lettura/leggiTutti";
import { piano } from "./nuovo-anno/piano";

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
  const [alunni, setAlunni] = useState<AlunnoRiga[]>([]);
  const [scarti, setScarti] = useState<ErroreRiga[]>([]);
  const [tieni, setTieni] = useState<boolean | null>(null);

  const azzera = () => { setTieni(null); setLetto(null); setErrore(""); setAnno(""); setSostituisci(false); setAlunni([]); setScarti([]); };

  /** Chiusura chiesta dall'utente: se c'è un elenco non ancora importato chiede conferma. */
  const chiudi = (o: boolean) => {
    if (invio) return;
    if (!o && letto && !invio && !window.confirm("Chiudere? L'elenco non ancora importato andrà perso.")) return;
    if (!o) azzera();
    onOpenChange(o);
  };

  const scegli = async (file: File | undefined) => {
    if (!file) return;
    setLeggendo(true);
    setErrore("");
    try {
      const r = await leggiFile(file);
      if (typeof r === "string") setErrore(r);
      else if (!letto) { setLetto(r); setAnno(r.annoSuggerito); setAlunni(r.alunni); setScarti(r.errori); }
      else if (r.annoDalFile && r.annoSuggerito !== annoOk) setErrore(`Il secondo file è dell'anno ${r.annoSuggerito}: non lo unisco.`);
      else {
        const nuovi = new Set(r.alunni.map((a) => a.fiscal_code));
        const doppi = alunni.filter((a) => nuovi.has(a.fiscal_code)).length;
        setAlunni([...alunni.filter((a) => !nuovi.has(a.fiscal_code)), ...r.alunni]);
        setScarti([...scarti, ...r.errori]);
        toast.success(`${r.nomeFile}: ${r.alunni.length - doppi} aggiunti, ${doppi} già presenti e aggiornati.`);
      }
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
    if (sostituisci && tieni === null) { toast.error("Scegli cosa fare con DOC e ATA."); return; }
    setInvio(true);
    let inseriti = 0;
    let aggiornati = 0;
    try {
      // Il piano si prepara e si conferma prima di scrivere; si esegue solo dopo un'importazione riuscita.
      const p = sostituisci ? piano(await leggiTutti(), annoOk, new Set(alunni.map((a) => a.fiscal_code)), tieni === true) : null;
      if (p?.elimina.length) {
        const nomi = p.elimina.filter((a) => a.school_year === annoOk).map((a) => `${a.last_name} ${a.first_name}`);
        const testo = `Saranno eliminate ${p.elimina.length} schede (${p.elimina.length - nomi.length} di anni precedenti).${nomi.length ? `\nDel ${annoOk}, non in elenco: ${nomi.slice(0, 20).join(", ")}${nomi.length > 20 ? "…" : ""}` : ""}${scarti.length ? `\nATTENZIONE: ${scarti.length} righe scartate non sono ancora corrette.` : ""}\n\nScrivi CANCELLA per confermare.`;
        if (window.prompt(testo) !== "CANCELLA") { setInvio(false); return; }
      }
      for (const blocco of aBlocchi(alunni)) {
        const { data, error } = await supabase.rpc("import_students", { _school_year: annoOk, _rows: blocco as unknown as Json });
        if (error) throw error;
        inseriti += data?.[0]?.inserted ?? 0;
        aggiornati += data?.[0]?.updated ?? 0;
      }
      let rimossi = 0;
      if (p) {
        for (const gruppo of aBlocchi(p.elimina.map((a) => a.id), 100)) {
          const { error } = await supabase.from("students").delete().in("id", gruppo);
          if (error) throw error;
        }
        for (const gruppo of aBlocchi(p.sposta.map((a) => a.id), 100)) {
          const { error } = await supabase.from("students").update({ school_year: annoOk }).in("id", gruppo);
          if (error) throw error;
        }
        rimossi = p.elimina.length;
      }
      toast.success(`Alunni ${annoOk}: ${inseriti} nuovi, ${aggiornati} aggiornati${sostituisci ? `, ${rimossi} eliminati` : ""}.`);
      onImportato?.(annoOk);
      setInvio(false);
      // Importazione riuscita: si chiude senza chiedere conferma.
      azzera();
      onOpenChange(false);
    } catch (e) {
      setInvio(false);
      const m = e instanceof Error ? e.message : "";
      toast.error(m.includes("TOO_MANY_ROWS") ? "Troppi alunni in un solo invio." : `Importazione non riuscita${inseriti ? ` (già importati ${inseriti + aggiornati})` : ""}: riprova.`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={chiudi}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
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
            <p className="text-sm text-muted-foreground">File: <span className="font-medium text-foreground">{letto.nomeFile}</span> · {alunni.length} in elenco</p>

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

            <Anteprima alunni={alunni} scarti={scarti} anno={annoOk ?? letto.annoSuggerito} onAlunni={setAlunni} onScarti={setScarti} />
            <Button variant="outline" size="sm" disabled={leggendo || invio} onClick={() => input.current?.click()}>Aggiungi un altro file Excel</Button>
            {errore && <p role="alert" className="text-sm text-destructive">{errore}</p>}

            <p className="text-xs text-muted-foreground">Se un alunno è già presente (stesso codice fiscale e stesso anno), i suoi dati vengono aggiornati, non duplicati.</p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={sostituisci} onChange={(e) => setSostituisci(e.target.checked)} />
              <span>Tutto nuovo: elimina gli anni precedenti e chi, nel {annoOk ?? "quest'anno"}, non è in questo elenco.</span>
            </label>
            {sostituisci && (
              <fieldset className="rounded-lg border p-3 text-sm">
                <legend className="font-medium">DOC e ATA non presenti nell'elenco</legend>
                <label className="mr-4"><input type="radio" name="staff" checked={tieni === true} onChange={() => setTieni(true)} /> Tienili</label>
                <label><input type="radio" name="staff" checked={tieni === false} onChange={() => setTieni(false)} /> Cancellali tutti</label>
              </fieldset>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => chiudi(false)} disabled={invio}>Annulla</Button>
          {letto && <Button variant="outline" onClick={() => { if (window.confirm("Scartare l'elenco e le modifiche?")) { setLetto(null); setErrore(""); } }} disabled={invio}>Cambia file</Button>}
          {letto && (
            <Button onClick={() => { void importa(); }} disabled={invio || !annoOk || alunni.length === 0}>
              {invio && <Loader2 className="h-4 w-4 animate-spin" />} Importa {alunni.length} persone{annoOk ? ` nel ${annoOk}` : ""}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
