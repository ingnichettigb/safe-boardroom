/* File: ArchivioPage.tsx | Percorso: src/features/archivio/ArchivioPage.tsx | 30/12/2026
 * Scopo: elenco dei corsi archiviati, filtri e ricerca per corso o per nome. */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { annoSessione } from "@/features/alunni/anagrafica";
import { CORSI, type CorsoKind } from "@/features/registro/corsi";
import { etichettaCorso } from "@/features/registro/sedute";
import { dataIt } from "@/features/date-previste/testo/testo";
import { COLORI } from "@/features/sessioni/colori";
import { classCourseLabel } from "@/lib/safeboard";
import { useArchivia, useDati } from "./dati";
import { sedute, storia, type Session } from "./logica";

const quando = (s: Session) => dataIt(s.held_date) || new Date(s.created_at).toLocaleDateString("it-IT");
const descrivi = (s: Session) => [classCourseLabel(s), etichettaCorso(s), s.title, s.code, quando(s)].filter(Boolean).join(" · ");
const pulisci = (t: string) => t.toLocaleLowerCase("it").normalize("NFD").replace(/\p{M}/gu, "");

export function ArchivioPage() {
  const dati = useDati();
  const archivia = useArchivia();
  const [cerca, setCerca] = useState("");
  const [anno, setAnno] = useState("");
  const [tipo, setTipo] = useState("");
  const parole = pulisci(cerca).split(/\s+/).filter(Boolean);
  const trova = (t: string) => parole.every((p) => pulisci(t).includes(p));
  const tutte = dati.data?.sessioni ?? [];
  const archiviate = tutte.filter((s) => s.archived_at && !s.deleted_at);
  const anni = [...new Set(archiviate.map((s) => annoSessione(s.school_year, s.created_at)))].sort().reverse();
  const elenco = archiviate
    .filter((s) => (!anno || annoSessione(s.school_year, s.created_at) === anno) && (!tipo || s.course_kind === tipo) && trova(descrivi(s)))
    .sort((a, b) => (b.held_date ?? b.created_at).localeCompare(a.held_date ?? a.created_at));
  const persone = dati.data && cerca.trim().length >= 2 ? storia(dati.data).filter((v) => trova(v.nome)) : [];
  const apri = (s: Session) => (
    <>
      <Button variant="outline" size="sm" asChild><Link to="/regia/$code" params={{ code: s.code }}>Apri</Link></Button>
      <Button variant="outline" size="sm" asChild><Link to="/registro/$code" params={{ code: s.code }}>Registro</Link></Button>
    </>
  );
  const scelta = "h-9 rounded-md border bg-background px-2 text-sm";
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Archivio corsi</h1>
        <Button variant="ghost" asChild><Link to="/">← Sessioni</Link></Button>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <Input className="min-w-60 flex-1" aria-label="Cerca" placeholder="Cerca classe, sigla, codice, data o cognome" value={cerca} onChange={(e) => setCerca(e.target.value)} />
        <select aria-label="Anno scolastico" className={scelta} value={anno} onChange={(e) => setAnno(e.target.value)}>
          <option value="">Tutti gli anni</option>
          {anni.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select aria-label="Tipo di corso" className={scelta} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Tutti i corsi</option>
          {(Object.keys(CORSI) as CorsoKind[]).map((k) => <option key={k} value={k}>{CORSI[k].scelta}</option>)}
        </select>
      </div>
      {dati.isError && <p className="mt-4 text-destructive">Lettura non riuscita: ricarica la pagina.</p>}
      {dati.isPending && <p className="mt-4 text-muted-foreground">Caricamento…</p>}
      {persone.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xl font-bold">Persone trovate (corsi attivi e archiviati)</h2>
          <ul className="mt-2 space-y-2">
            {persone.slice(0, 100).map((v, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-4 py-2 text-sm">
                <span className="flex-1"><b>{v.nome}</b> ({v.classe}) · <b>{v.esito}</b> · {descrivi(v.sessione)} · {v.sessione.archived_at ? "archiviato" : "attivo"}</span>
                {apri(v.sessione)}
              </li>
            ))}
          </ul>
          {persone.length > 100 && <p className="text-sm">Mostrati i primi 100: scrivi anche il nome.</p>}
        </section>
      )}
      <h2 className="mt-8 text-xl font-bold">Corsi archiviati ({elenco.length})</h2>
      <ul className="mt-2 space-y-2">
        {elenco.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-4 py-2 text-sm" style={{ borderLeft: `8px solid ${COLORI[s.course_kind ?? ""]?.colore ?? "#64748b"}` }}>
            <span className="flex-1">{descrivi(s)}</span>
            {apri(s)}
            <Button variant="outline" size="sm" onClick={() => { void archivia(sedute(s, tutte).map((x) => x.id), false); }}>Riporta tra i corsi attivi</Button>
          </li>
        ))}
      </ul>
      {dati.data && !elenco.length && <p className="text-muted-foreground">Nessun corso archiviato per la scelta fatta.</p>}
    </main>
  );
}
