/* File: src/features/scuola/DatiScuolaPage.tsx | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: schermata "Dati scuola" */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import attuale from "@/features/registro/assets/intestazione-aselli.png";
import { INIZIO, PREDEFINITI, applica, valida, type DatiScuola, type Docente, type Versione } from "./dati";
import { salvaVersioni, useVersioni } from "./db";

const CAMPI = [
  ["scuola", "Nome della scuola"], ["indirizzo", "Sede del corso (indirizzo)"], ["localita", "Località (per le firme)"],
  ["email", "Email"], ["telefono", "Telefono"], ["dirigente", "Dirigente scolastico (con titolo)"],
] as const;
const PROGETTO = [["approvato", "approvato il"], ["protocollato", "protocollato il"], ["protocollo", "Nr di protocollo"]] as const;
const dataIt = (g: string) => (g === INIZIO ? "dall’inizio" : new Date(`${g}T12:00`).toLocaleDateString("it-IT"));
const oggi = () => new Date().toLocaleDateString("sv-SE");

export function DatiScuolaPage() {
  const q = useVersioni();
  if (q.isPending) return <p className="p-6">Caricamento…</p>;
  if (q.isError) return <p className="p-6 text-destructive">Dati non disponibili: accedi dalla schermata principale ed esegui docs/sql/dati_scuola.sql.</p>;
  return <Modulo versioni={q.data} ricarica={() => q.refetch()} />;
}

function Modulo({ versioni, ricarica }: { versioni: Versione[]; ricarica: () => Promise<unknown> }) {
  const [iniziali, setIniziali] = useState<DatiScuola>(() => valida(versioni, oggi()));
  const [d, setD] = useState(iniziali);
  const [chiedi, setChiedi] = useState(false);
  const [dal, setDal] = useState(oggi);
  const [busy, setBusy] = useState(false);
  const cambi = Object.fromEntries(Object.entries(d).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(iniziali[k as keyof DatiScuola]))) as Partial<DatiScuola>;
  const docente = (i: number, p: Partial<Docente>) => setD({ ...d, docenti: d.docenti.map((x, n) => (n === i ? { ...x, ...p } : x)) });

  const carica = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type) || file.size > 1_000_000) return void toast.error("Serve un'immagine PNG o JPG di massimo 1 MB.");
    const r = new FileReader();
    r.onload = () => setD((x) => ({ ...x, intestazione: String(r.result) }));
    r.readAsDataURL(file);
  };
  const salva = async (da: string | null) => {
    setBusy(true);
    try {
      await salvaVersioni(applica(versioni, cambi, da));
      await ricarica();
      setIniziali(d);
      setChiedi(false);
      toast.success("Dati salvati");
    } catch {
      toast.error("Salvataggio non riuscito");
    }
    setBusy(false);
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <Button variant="ghost" asChild><Link to="/">← Schermata principale</Link></Button>
      <h1 className="text-3xl font-bold">Dati scuola</h1>

      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">Intestazione dei documenti</h2>
        <img src={d.intestazione || attuale} alt="Intestazione attuale" className="w-full rounded-md bg-white p-2" />
        <p className="text-sm text-muted-foreground">Carica un'unica immagine con l'intestazione completa: stemma, logo, nome della scuola, indirizzo, telefono, email, sito e codice fiscale. Sostituisce tutta l'intestazione attuale.</p>
        <label className="block text-sm font-semibold">Carica nuova intestazione
          <Input type="file" accept="image/png,image/jpeg" onChange={(e) => carica(e.target.files?.[0])} />
        </label>
      </section>

      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">Testi per i documenti</h2>
        {CAMPI.map(([k, nome]) => (
          <label key={k} className="block text-sm font-semibold">{nome}
            <Input value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
          </label>
        ))}
      </section>

      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">Formatori docenti</h2>
        <p className="text-sm text-muted-foreground">Nei documenti compare il primo dell'elenco.</p>
        {d.docenti.map((x, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[7rem_1fr_1fr_auto]">
            <Input aria-label="Titolo" placeholder="Titolo" value={x.titolo} onChange={(e) => docente(i, { titolo: e.target.value })} />
            <Input aria-label="Cognome e nome" placeholder="Cognome e nome" value={x.nome} onChange={(e) => docente(i, { nome: e.target.value })} />
            <Input aria-label="Ruolo" placeholder="Ruolo" value={x.ruolo} onChange={(e) => docente(i, { ruolo: e.target.value })} />
            <Button variant="ghost" disabled={d.docenti.length === 1} onClick={() => setD({ ...d, docenti: d.docenti.filter((_, n) => n !== i) })}>Togli</Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setD({ ...d, docenti: [...d.docenti, { titolo: "", nome: "", ruolo: "" }] })}>Aggiungi docente</Button>
      </section>

      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">Progetto formativo</h2>
        <p className="text-sm text-muted-foreground">Compare nella pagina 4 del verbale. Per un nuovo protocollo scegli “Vale dal…”: i corsi precedenti conservano i vecchi valori.</p>
        {PROGETTO.map(([k, nome]) => (
          <label key={k} className="block text-sm font-semibold">{nome}
            <Input value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
          </label>
        ))}
        <h3 className="pt-2 font-bold">Storico</h3>
        <ul className="space-y-1 text-sm">
          {(versioni.length ? versioni : [{ valid_from: INIZIO, data: PREDEFINITI }]).map((v) => {
            const x = { ...PREDEFINITI, ...v.data };
            return <li key={v.valid_from}>Vale {v.valid_from === INIZIO ? "" : "dal "}{dataIt(v.valid_from)}: approvato il {x.approvato}, protocollato il {x.protocollato}, n. {x.protocollo}</li>;
          })}
        </ul>
      </section>

      <Button size="lg" disabled={!Object.keys(cambi).length} onClick={() => { setDal(oggi()); setChiedi(true); }}>Salva</Button>

      <Dialog open={chiedi} onOpenChange={setChiedi}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Da quando vale la modifica?</DialogTitle>
            <DialogDescription>I corsi con la prima seduta prima della data scelta conservano i dati vecchi.</DialogDescription>
          </DialogHeader>
          <label className="block text-sm font-semibold">Dal
            <Input type="date" value={dal} onChange={(e) => setDal(e.target.value)} />
          </label>
          <Button disabled={busy || !dal} onClick={() => void salva(dal)}>Vale dal {dal ? new Date(`${dal}T12:00`).toLocaleDateString("it-IT") : "…"}</Button>
          <Button variant="outline" disabled={busy} onClick={() => void salva(null)}>Vale per tutto, anche per i corsi vecchi</Button>
        </DialogContent>
      </Dialog>
    </main>
  );
}
