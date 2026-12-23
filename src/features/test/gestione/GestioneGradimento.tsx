/* ==========================================================================
 * Titolo:         GestioneGradimento.tsx
 * Revisione:      03
 * Data revisione: 23/12/2026 21:49
 * Percorso:       src/features/test/gestione/GestioneGradimento.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Editor delle domande del gradimento, con Excel e pubblicazione.
 * Modifiche:      Chiudi rinominato Indietro.
 *                 Precedente: Visibili e modificabili le 4 risposte e la sottodomanda, anche in Excel.
 *                 Precedente: Prima emissione.
 * ========================================================================== */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DI_SERIE, SCALA, type Foglio } from "@/features/gradimento/domande";
import { dbAccesso } from "../identita/db";

type Voce = { titolo: string; testo: string; massimo: string; etichette?: string[]; perche?: string; attiva: boolean };
const PERCHE = "Perché? (obbligatorio)";
const etichette = (d: Voce) => SCALA.slice(0, 3).map((v, n) => d.etichette?.[n] ?? v.testo);
type Bozza = { domande: Voce[]; finale: string; risposte: Foglio["risposte"] };
const CAMPI = [["titolo", "Titolo"], ["testo", "Domanda"]] as const;
const RISPOSTE = [["si", "Risposta Sì"], ["no", "Risposta No"], ["nessuna", "Risposta nessuna domanda"]] as const;
const iniziale = (): Bozza => ({ domande: DI_SERIE.domande.map((d) => ({ ...d, attiva: true })), finale: DI_SERIE.finale, risposte: { ...DI_SERIE.risposte } });

function esporta(b: Bozza) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(b.domande.map((d) => ({ Titolo: d.titolo, Domanda: d.testo, "Voto 1": etichette(d)[0], "Voto 2": etichette(d)[1], "Voto 3": etichette(d)[2], "Voto 4": d.massimo, Sottodomanda: d.perche ?? PERCHE, Attiva: d.attiva ? "SI" : "NO" }))), "Domande");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ "Domanda finale": b.finale, Si: b.risposte.si, No: b.risposte.no, Nessuna: b.risposte.nessuna }]), "Finale");
  XLSX.writeFile(wb, "gradimento.xlsx");
}

async function importa(file: File): Promise<Bozza> {
  const wb = XLSX.read(await file.arrayBuffer());
  const righe = (nome: string) => XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[nome]!);
  const s = (x: unknown) => String(x ?? "").trim();
  const domande = righe("Domande").filter((r) => s(r["Domanda"])).map((r) => ({ titolo: s(r["Titolo"]), testo: s(r["Domanda"]), massimo: s(r["Voto 4"] ?? r["Voto massimo"]), etichette: SCALA.slice(0, 3).map((v, n) => s(r[`Voto ${n + 1}`]) || v.testo), perche: s(r["Sottodomanda"]) || PERCHE, attiva: s(r["Attiva"]).toUpperCase() !== "NO" }));
  const f = righe("Finale")[0]!;
  if (!domande.length) throw new Error("vuoto");
  return { domande, finale: s(f["Domanda finale"]), risposte: { si: s(f["Si"]), no: s(f["No"]), nessuna: s(f["Nessuna"]) } };
}

export function GestioneGradimento({ userId, onTest, onChiudi }: { userId: string; onTest: () => void; onChiudi: () => void }) {
  const [b, setB] = useState<Bozza | null>(null);
  const [modificato, setModificato] = useState(false);
  useEffect(() => {
    void dbAccesso().from("test_bank").select("draft").eq("kind", "gradimento").maybeSingle().then(({ data, error }) => {
      if (error) toast.error("Archivio non disponibile: esegui gli script SQL.");
      else setB((data?.draft as Bozza | undefined) ?? iniziale());
    });
  }, []);
  const esci = (vai: () => void) => { if (!modificato || window.confirm("Uscire senza salvare la bozza?")) vai(); };
  const cambia = (nuova: Bozza) => { setB(nuova); setModificato(true); };
  const una = (i: number, patch: Partial<Voce>) => cambia({ ...b!, domande: b!.domande.map((d, n) => (n === i ? { ...d, ...patch } : d)) });
  const salva = async () => {
    const { error } = await dbAccesso().from("test_bank").upsert({ owner_id: userId, kind: "gradimento", draft: b });
    if (error) toast.error("Bozza non salvata.");
    else setModificato(false);
    return !error;
  };
  const pubblica = async () => {
    if (!window.confirm("Pubblicare il gradimento? Vale per le sedute che non hanno ancora schede, dalla prossima apertura.") || !(await salva())) return;
    const { error } = await dbAccesso().rpc("publish_survey");
    if (error) toast.error("Non pubblicato: compila tutti i campi e verifica di aver eseguito gradimento_gestione.sql.");
    else toast.success("Gradimento pubblicato.");
  };
  const carica = async (file: File) => {
    try {
      const nuova = await importa(file);
      if (window.confirm(`Sostituire la bozza con ${nuova.domande.length} domande del file?`)) cambia(nuova);
    } catch {
      toast.error("File non letto: usa il formato esportato.");
    }
  };

  return (
    <main className="min-h-screen bg-background px-6 py-4">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background py-3">
        <Button variant="outline" onClick={() => esci(onChiudi)}>← Indietro</Button>
        <h1 className="text-xl font-bold">Gestione gradimento</h1>
        <Button variant="outline" onClick={() => esci(onTest)}>Vai ai test</Button>
        <Button variant="secondary" disabled={!b} onClick={() => void salva().then((ok) => ok && toast.success("Bozza salvata."))}>Salva bozza{modificato && " *"}</Button>
        <Button disabled={!b} onClick={() => void pubblica()}>Pubblica</Button>
        <Button variant="outline" disabled={!b} onClick={() => esporta(b!)}>Esporta Excel</Button>
        <label className="cursor-pointer rounded-md border px-3 py-2 text-sm font-medium">Importa Excel
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void carica(f); e.target.value = ""; }} />
        </label>
      </header>
      {b && (
        <div className="max-w-3xl">
          {b.domande.map((d, i) => (
            <fieldset key={i} className={`mt-4 space-y-2 rounded-xl border p-3 ${d.attiva ? "" : "opacity-50"}`}>
              <legend className="px-1 font-semibold">Domanda {i + 1}</legend>
              {CAMPI.map(([k, etichetta]) => (
                <label key={k} className="block text-xs">{etichetta}
                  <Input value={d[k]} onChange={(e) => una(i, { [k]: e.target.value })} />
                </label>
              ))}
              {SCALA.map((v, n) => (
                <label key={v.voto} className="flex items-center gap-2 text-sm">
                  <span className="w-14">{v.voto} {v.faccina}</span>
                  <Input aria-label={`Risposta ${v.voto}`} value={v.voto === 4 ? d.massimo : etichette(d)[n]}
                    onChange={(e) => una(i, v.voto === 4 ? { massimo: e.target.value } : { etichette: etichette(d).map((x, m) => (m === n ? e.target.value : x)) })} />
                </label>
              ))}
              <label className="block text-xs">Sottodomanda (compare con i voti 1 e 2)
                <Input value={d.perche ?? PERCHE} onChange={(e) => una(i, { perche: e.target.value })} />
              </label>
              <Button size="sm" variant="ghost" onClick={() => una(i, { attiva: !d.attiva })}>{d.attiva ? "Disattiva" : "Riattiva"}</Button>
            </fieldset>
          ))}
          <Button className="mt-4" variant="secondary" onClick={() => cambia({ ...b, domande: [...b.domande, { titolo: "", testo: "", massimo: "SI !", attiva: true }] })}>Nuova domanda</Button>
          <fieldset className="my-4 space-y-2 rounded-xl border p-3">
            <legend className="px-1 font-semibold">Domanda finale</legend>
            <Input aria-label="Domanda finale" value={b.finale} onChange={(e) => cambia({ ...b, finale: e.target.value })} />
            {RISPOSTE.map(([k, etichetta]) => (
              <label key={k} className="block text-xs">{etichetta}
                <Input value={b.risposte[k]} onChange={(e) => cambia({ ...b, risposte: { ...b.risposte, [k]: e.target.value } })} />
              </label>
            ))}
          </fieldset>
        </div>
      )}
    </main>
  );
}
