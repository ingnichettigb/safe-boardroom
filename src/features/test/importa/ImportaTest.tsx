/* File: src/features/test/importa/ImportaTest.tsx | Importa da Excel i risultati del test. */
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Abbina } from "@/features/importa/Abbina";
import { abbina } from "@/features/importa/nomi";
import { leggiTest, type RigaTest } from "./leggi";

type Candidato = { nome: string; token: string; cf: string };
type Props = {
  sessionId: string; kind: string; versione: number | null;
  domande: readonly { testo: string; opzioni: readonly string[] }[];
  candidati: Candidato[]; onFatto: () => unknown;
};

export function ImportaTest({ sessionId, kind, versione, domande, candidati, onFatto }: Props) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState("");
  const [tabella, setTabella] = useState<unknown[][]>([]);
  const [scelte, setScelte] = useState<Record<string, number>>({});
  const [confermato, setConfermato] = useState(false);
  const [righe, setRighe] = useState<RigaTest[]>([]);
  const [coppie, setCoppie] = useState<(string | null)[]>([]);
  const [invio, setInvio] = useState(false);
  const nomi = candidati.map((c) => c.nome);
  const associate = coppie.filter(Boolean).length;
  const chiudi = () => { setAperto(false); setRighe([]); setTesto(""); setScelte({}); setConfermato(false); };

  const leggi = async (dati: ArrayBuffer | string) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(dati, typeof dati === "string" ? { type: "string", raw: true } : {});
      const celle = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]!]!, { header: 1 });
      const lette = leggiTest(celle, domande).righe;
      setTabella(celle);
      // Prima il nome scritto nel modulo, poi l'email.
      const daNome = abbina(lette.map((r) => r.nome), nomi);
      const daEmail = abbina(lette.map((r) => r.voce), nomi.filter((n) => !daNome.includes(n)));
      setRighe(lette);
      setCoppie(daNome.map((n, i) => n ?? daEmail[i] ?? null));
    } catch (e) {
      toast.error((e as Error).message || "File non letto.");
    }
  };

  const letto = righe.length ? leggiTest(tabella, domande, scelte) : null;
  const dubbi = letto?.dubbi ?? [];
  const daScegliere = dubbi.some((d) => !d.scelta);

  const importa = async () => {
    setInvio(true);
    let fatti = 0;
    const falliti: string[] = [];
    for (const [i, r] of (letto?.righe ?? []).entries()) {
      const c = candidati.find((x) => x.nome === coppie[i]);
      if (!c) continue;
      const { error } = await supabase.rpc("submit_paper_manual" as never, {
        _session_id: sessionId, _participant_token: c.token, _kind: kind,
        _version: versione, _answers: r.answers, _cf: c.cf,
      } as never);
      if (error) falliti.push(`${c.nome} (${(error as { message: string }).message})`);
      else fatti++;
    }
    setInvio(false);
    if (falliti.length) toast.error(`Non importati: ${falliti.join(", ")}`, { duration: 20000 });
    toast.success(`Test importati: ${fatti}.`);
    await onFatto();
    chiudi();
  };

  return (
    <>
      <Button variant="outline" disabled={!domande.length} onClick={() => setAperto(true)}>Importa test da Excel</Button>
      <Dialog open={aperto} onOpenChange={(o) => !o && chiudi()}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Importa test</DialogTitle></DialogHeader>
          {!righe.length ? (
            <div className="space-y-3">
              <input type="file" accept=".xlsx,.xls,.csv" aria-label="File Excel"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.arrayBuffer().then(leggi); e.target.value = ""; }} />
              <Textarea aria-label="Incolla da Excel" rows={5} wrap="off" value={testo} onChange={(e) => setTesto(e.target.value)}
                placeholder="Oppure incolla qui le celle, con la riga dei titoli" />
              <Button disabled={!testo.trim()} onClick={() => void leggi(testo)}>Leggi le celle</Button>
            </div>
          ) : dubbi.length && !confermato ? (
            <div className="space-y-3 text-sm">
              <p className="font-semibold">Risposte scritte diversamente: controlla la corrispondenza.</p>
              {dubbi.map((d) => (
                <label key={d.id} className="block">{d.domanda + 1}. Nel file: «{d.testo}»
                  <select className="mt-1 w-full rounded-md border bg-card p-1" value={d.scelta} onChange={(e) => setScelte({ ...scelte, [d.id]: Number(e.target.value) })}>
                    <option value={0}>Scegli la risposta del programma</option>
                    {domande[d.domanda]!.opzioni.map((o, n) => <option key={n} value={n + 1}>{o}</option>)}
                  </select>
                </label>
              ))}
              <Button disabled={daScegliere} onClick={() => setConfermato(true)}>Confermo, avanti</Button>
            </div>
          ) : (
            <>
              <p className="text-sm">Test letti: {righe.length}. Associati: {associate}.</p>
              <Abbina voci={righe.map((r) => r.voce)} nomi={nomi} coppie={coppie} onChange={setCoppie} />
              <Button disabled={invio || !associate} onClick={() => void importa()}>Importa {associate} test</Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
