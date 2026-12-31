/* File: src/features/gradimento/ImportaGradimento.tsx | Importa le schede compilate fuori dal programma. */
import { useState } from "react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Abbina } from "@/features/importa/Abbina";
import { abbina } from "@/features/importa/nomi";
import { leggiRisposte, type Riga } from "./leggiRisposte";

type Props = { sessionId: string; quante: number; onFatto: () => void };

export function ImportaGradimento({ sessionId, quante, onFatto }: Props) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState("");
  const [righe, setRighe] = useState<Riga[]>([]);
  const [nomi, setNomi] = useState<string[]>([]);
  const [coppie, setCoppie] = useState<(string | null)[]>([]);
  const [invio, setInvio] = useState(false);

  const leggi = async (dati: ArrayBuffer | string) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(dati, typeof dati === "string" ? { type: "string", raw: true } : {});
      const lette = leggiRisposte(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]!]!, { header: 1 }), quante);
      // Presenti (nome del banco) e, in mancanza, iscritti al corso.
      const [banchi, iscritti] = await Promise.all([
        supabase.from("attendance_seats").select("student_name").eq("session_id", sessionId),
        supabase.from("session_participants").select("last_name, first_name").eq("session_id", sessionId),
      ]);
      const errore = banchi.error ?? iscritti.error;
      if (errore) throw errore;
      const visti = new Map<string, string>();
      for (const n of [...(banchi.data ?? []).map((b) => b.student_name), ...(iscritti.data ?? []).map((i) => `${i.last_name} ${i.first_name}`)]) {
        const k = n.toLowerCase().split(/\s+/).sort().join(" ");
        if (!visti.has(k)) visti.set(k, n);
      }
      const elenco = [...visti.values()].sort((a, b) => a.localeCompare(b, "it"));
      setNomi(elenco);
      setRighe(lette);
      setCoppie(abbina(lette.map((r) => r.voce), elenco));
    } catch (e) {
      toast.error((e as Error).message || "File non letto.");
    }
  };

  const associate = righe.flatMap((r, i) => (coppie[i] ? [{ name: coppie[i], answers: r.answers, reasons: r.reasons }] : []));
  const senzaPerche = righe.filter((r) => r.answers.some((v, n) => v <= 2 && !r.reasons[n + 1])).length;
  const chiudi = () => { setAperto(false); setRighe([]); setTesto(""); };

  const importa = async () => {
    setInvio(true);
    const { data, error } = await (supabase as unknown as SupabaseClient).rpc("import_satisfaction", { _session_id: sessionId, _rows: associate });
    setInvio(false);
    if (error) return void toast.error("Non importato: hai eseguito gradimento_importa.sql?");
    toast.success(`Importate ${data} schede su ${associate.length} (le altre c'erano già).`);
    onFatto();
    chiudi();
  };

  return (
    <>
      <Button variant="outline" onClick={() => setAperto(true)}>Importa gradimento da Excel</Button>
      <Dialog open={aperto} onOpenChange={(o) => !o && chiudi()}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Importa gradimento</DialogTitle></DialogHeader>
          {!righe.length ? (
            <div className="space-y-3">
              <input type="file" accept=".xlsx,.xls,.csv" aria-label="File Excel"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.arrayBuffer().then(leggi); e.target.value = ""; }} />
              <Textarea aria-label="Incolla da Excel" rows={5} wrap="off" value={testo} onChange={(e) => setTesto(e.target.value)}
                placeholder="Oppure incolla qui le celle, con la riga dei titoli" />
              <Button disabled={!testo.trim()} onClick={() => void leggi(testo)}>Leggi le celle</Button>
            </div>
          ) : (
            <>
              <p className="text-sm">Schede lette: {righe.length}. Associate: {associate.length}.</p>
              {senzaPerche > 0 && <p className="text-sm text-warning">{senzaPerche} schede hanno voti 1 o 2 senza «Perché».</p>}
              <Abbina voci={righe.map((r) => r.voce)} nomi={nomi} coppie={coppie} onChange={setCoppie} />
              <Button disabled={invio || !associate.length} onClick={() => void importa()}>Importa {associate.length} schede</Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
