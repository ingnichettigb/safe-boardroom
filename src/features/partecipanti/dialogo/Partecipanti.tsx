/** Pulsante e finestra "Partecipanti": si prepara l'elenco del corso per tempo (classi, singoli nomi, Excel). */
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { chiaveTesto } from "@/features/alunni/anagrafica";
import { leggiTutti } from "@/features/alunni/lettura/leggiTutti";
import { aggiungiPartecipanti, leggiPartecipanti, togliPartecipante } from "../dati/db";
import { leggiElenco } from "../excel/leggiElenco";

type Persona = { id?: string; last_name: string; first_name: string; class_name: string; fiscal_code: string };

export function Partecipanti({ sessionId, anno, size }: { sessionId: string; anno: string | null | undefined; size?: "sm" }) {
  const qc = useQueryClient();
  const [aperto, setAperto] = useState(false);
  const [cerca, setCerca] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const elenco = useQuery({ queryKey: ["partecipanti", sessionId], enabled: aperto, queryFn: () => leggiPartecipanti(sessionId) });
  const anagrafica = useQuery({
    queryKey: ["alunni-partecipanti", anno],
    enabled: aperto,
    queryFn: async () => {
      const tutti = await leggiTutti(anno ?? undefined);
      const ultimo = anno ?? tutti.map((a) => a.school_year).sort().at(-1);
      return tutti.filter((a) => a.school_year === ultimo);
    },
  });
  const lista = elenco.data ?? [];
  const persone = anagrafica.data ?? [];
  const classi = [...new Set(persone.map((a) => a.class_name))].sort((a, b) => a.localeCompare(b, "it", { numeric: true }));
  const dentro = new Set(lista.map((p) => p.fiscal_code));
  const k = chiaveTesto(cerca);
  const trovati = k ? persone.filter((a) => !dentro.has(a.fiscal_code) && chiaveTesto(`${a.last_name} ${a.first_name} ${a.class_name}`).includes(k)).slice(0, 8) : [];

  const esegui = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); }
    catch { toast.error("Operazione non riuscita: controlla di aver eseguito partecipanti.sql e riprova."); }
    await qc.invalidateQueries({ queryKey: ["partecipanti", sessionId] });
    setBusy(false);
  };
  const aggiungi = (p: Persona[]) => aggiungiPartecipanti(p.map((a) => ({ session_id: sessionId, student_id: a.id ?? null, last_name: a.last_name, first_name: a.first_name, class_name: a.class_name, fiscal_code: a.fiscal_code })));
  const daExcel = (file: File) => esegui(async () => {
    const r = await leggiElenco(file);
    if (!r.ok) { toast.error(r.messaggio); return; }
    const perCf = new Map(persone.map((a) => [a.fiscal_code, a]));
    await aggiungi(r.alunni.map((a) => perCf.get(a.fiscal_code) ?? a));
    const fuori = r.alunni.filter((a) => !perCf.has(a.fiscal_code)).length;
    toast.success(`${r.alunni.length} dal file${fuori ? `, ${fuori} non in anagrafica` : ""}${r.errori.length ? `, ${r.errori.length} righe scartate (righe ${r.errori.map((e) => e.riga).slice(0, 10).join(", ")})` : ""}.`);
  });

  return (
    <>
      <Button variant="outline" size={size} onClick={() => setAperto(true)}><Users className="h-4 w-4" /> Partecipanti</Button>
      <Dialog open={aperto} onOpenChange={setAperto}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Partecipanti previsti: {lista.length}</DialogTitle>
            <DialogDescription>Aggiungi una o più classi, singoli nomi o un file Excel.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-3">
            <select aria-label="Aggiungi classe" className="h-10 rounded-md border border-input bg-background px-2 text-sm" value="" disabled={busy}
              onChange={(e) => { const c = e.target.value; void esegui(() => aggiungi(persone.filter((a) => a.class_name === c))); }}>
              <option value="">Aggiungi una classe…</option>
              {classi.map((c) => <option key={c}>{c}</option>)}
            </select>
            <Button variant="outline" disabled={busy || anagrafica.isPending} onClick={() => file.current?.click()}><FileSpreadsheet className="h-4 w-4" /> Aggiungi nomi da file Excel</Button>
            <input ref={file} type="file" accept=".xls,.xlsx" className="sr-only" aria-label="File Excel dei partecipanti" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void daExcel(f); }} />
          </div>
          <Input aria-label="Cerca un nome" placeholder="Cerca un nome da aggiungere" value={cerca} onChange={(e) => setCerca(e.target.value)} />
          {trovati.map((a) => (
            <button key={a.id} type="button" disabled={busy} className="rounded-md border px-3 py-1 text-left text-sm hover:bg-accent" onClick={() => { setCerca(""); void esegui(() => aggiungi([a])); }}>
              + {a.last_name} {a.first_name} ({a.class_name})
            </button>
          ))}
          <ul className="max-h-72 overflow-y-auto rounded-lg border text-sm">
            {lista.map((p) => (
              <li key={p.fiscal_code} className="flex items-center gap-2 border-b px-3 py-1">
                <span className="flex-1">{p.last_name} {p.first_name}</span><span className="text-muted-foreground">{p.class_name}</span>
                <Button variant="ghost" size="icon" disabled={busy} aria-label={`Togli ${p.last_name} ${p.first_name}`} onClick={() => void esegui(() => togliPartecipante(sessionId, p.fiscal_code))}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-end gap-3">
            <p className="text-xs text-muted-foreground">Le modifiche si salvano subito.</p>
            <Button disabled={busy} onClick={() => { toast.success(`Elenco confermato: ${lista.length} partecipanti.`); setAperto(false); }}>Conferma elenco</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
