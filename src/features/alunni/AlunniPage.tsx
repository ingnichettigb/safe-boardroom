/**
 * File:        AlunniPage.tsx
 * Percorso:    src/features/alunni/AlunniPage.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Pagina "Alunni e classi" (solo formatore): carica Excel, elenco per anno e classe, aggiungi, modifica, cancella alunno, classe, anno o tutto.
 */
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, EyeOff, FileSpreadsheet, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { annoPredefinito, chiaveTesto } from "./anagrafica";
import { aggiorna, eliminaAlunno, eliminaAnno, eliminaClasse, eliminaTutto, useAlunni, useAnni, type Alunno } from "./dati";
import { ConfermaForte, type Conferma } from "./ConfermaForte";
import { ImportaAlunni } from "./ImportaAlunni";
import { SchedaAlunno } from "./SchedaAlunno";

const dataIt = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");
const cfNascosto = (cf: string) => `${cf.slice(0, 6)}••••••••••`;

export function AlunniPage() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background" />;
  if (!user)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );
  return <Gestione userId={user.id} />;
}

function Gestione({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const anni = useAnni(userId);
  const [annoScelto, setAnnoScelto] = useState<string | null>(null);
  const elencoAnni = anni.data ?? [];
  const anno = annoScelto && elencoAnni.includes(annoScelto) ? annoScelto : (elencoAnni[0] ?? annoPredefinito());
  const lista = useAlunni(userId, elencoAnni.includes(anno) ? anno : undefined);
  const alunni = useMemo(() => lista.data ?? [], [lista.data]);

  const [classe, setClasse] = useState("");
  const [ricerca, setRicerca] = useState("");
  const [mostraCf, setMostraCf] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [scheda, setScheda] = useState<{ alunno: Alunno | null } | null>(null);
  const [conferma, setConferma] = useState<Conferma | null>(null);

  const classi = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of alunni) m.set(a.class_name, (m.get(a.class_name) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "it", { numeric: true }));
  }, [alunni]);
  const classeAttiva = classe && classi.some(([c]) => c === classe) ? classe : "";
  const visibili = useMemo(() => {
    const k = chiaveTesto(ricerca);
    return alunni.filter((a) => (!classeAttiva || a.class_name === classeAttiva) && (!k || chiaveTesto(`${a.last_name} ${a.first_name} ${a.class_name} ${a.fiscal_code}`).includes(k)));
  }, [alunni, classeAttiva, ricerca]);

  const dopoCancellazione = async (n: number, testo: string) => {
    await aggiorna(qc);
    toast.success(`${testo}: ${n} ${n === 1 ? "alunno eliminato" : "alunni eliminati"}.`);
  };
  const prova = (fn: () => Promise<number>, testo: string) => async () => {
    try { await dopoCancellazione(await fn(), testo); }
    catch { toast.error("Cancellazione non riuscita: riprova."); throw new Error("fallita"); }
  };
  const chiediUno = (a: Alunno) => setConferma({
    titolo: "Eliminare l'alunno?",
    descrizione: `${a.last_name} ${a.first_name} (${a.class_name}, ${a.school_year}) sarà tolto dall'anagrafica.`,
    azione: "Elimina",
    esegui: prova(() => eliminaAlunno(a.id), "Alunno"),
  });
  const chiediClasse = (c: string, n: number) => setConferma({
    titolo: `Eliminare la classe ${c}?`,
    descrizione: `Verranno eliminati i ${n} alunni della classe ${c} nell'anno ${anno}.`,
    azione: "Elimina la classe",
    ...(n > 5 ? { parola: "CANCELLA" } : {}),
    esegui: prova(() => eliminaClasse(anno, c), `Classe ${c}`),
  });
  const chiediAnno = () => setConferma({
    titolo: `Cancellare tutto l'anno ${anno}?`,
    descrizione: `Verranno eliminati tutti i ${alunni.length} alunni dell'anno scolastico ${anno}, di tutte le classi. Serve per ripartire con il nuovo anno. Gli altri anni non cambiano.`,
    azione: "Cancella l'anno",
    parola: "CANCELLA",
    esegui: prova(() => eliminaAnno(anno), `Anno ${anno}`),
  });
  const chiediTutto = () => setConferma({
    titolo: "Cancellare TUTTA l'anagrafica?",
    descrizione: `Verranno eliminati gli alunni di tutti gli anni scolastici (${elencoAnni.join(", ")}). L'operazione non si può annullare.`,
    azione: "Cancella tutto",
    parola: "CANCELLA TUTTO",
    esegui: prova(eliminaTutto, "Anagrafica"),
  });

  const vuoto = !lista.isLoading && !anni.isLoading && elencoAnni.length === 0;

  return (
    <main className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
        <Button variant="secondary" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /> Sessioni</Link></Button>
        <Logo />
        <p className="ml-auto text-sm text-muted-foreground">Dati riservati: li vedi solo tu.</p>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-3xl font-bold">Alunni e classi</h1>
          <Button onClick={() => setImportOpen(true)}><FileSpreadsheet className="h-4 w-4" /> Carica Excel</Button>
          <Button variant="outline" onClick={() => setScheda({ alunno: null })}><UserPlus className="h-4 w-4" /> Aggiungi alunno</Button>
        </div>

        {vuoto ? (
          <div className="mt-10 rounded-2xl border border-dashed p-10 text-center">
            <p className="text-lg font-medium">Nessun alunno in anagrafica.</p>
            <p className="mt-1 text-sm text-muted-foreground">Carica l'elenco Excel della scuola (Cognome, Nome, Classe, Codice fiscale, Luogo e Data di nascita).</p>
            <Button className="mt-5" onClick={() => setImportOpen(true)}><FileSpreadsheet className="h-4 w-4" /> Carica Excel</Button>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-end gap-4">
              <div className="space-y-1">
                <label htmlFor="anno-sel" className="text-sm font-medium">Anno scolastico</label>
                <select id="anno-sel" className="block h-10 rounded-md border border-input bg-background px-3 text-sm" value={anno} onChange={(e) => { setAnnoScelto(e.target.value); setClasse(""); }}>
                  {(elencoAnni.length ? elencoAnni : [anno]).map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <Input aria-label="Cerca" className="max-w-xs" placeholder="Cerca cognome, nome, classe, codice fiscale" value={ricerca} onChange={(e) => setRicerca(e.target.value)} />
              <Button variant="ghost" size="sm" onClick={() => setMostraCf((v) => !v)}>
                {mostraCf ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {mostraCf ? "Nascondi" : "Mostra"} codici fiscali
              </Button>
              <p className="ml-auto text-sm text-muted-foreground">{alunni.length} alunni · {classi.length} classi</p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Classi">
              <Button size="sm" variant={classeAttiva === "" ? "default" : "outline"} onClick={() => setClasse("")}>Tutte ({alunni.length})</Button>
              {classi.map(([c, n]) => (
                <Button key={c} size="sm" variant={classeAttiva === c ? "default" : "outline"} onClick={() => setClasse(c)}>{c} ({n})</Button>
              ))}
              {classeAttiva && (
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => chiediClasse(classeAttiva, classi.find(([c]) => c === classeAttiva)?.[1] ?? 0)}>
                  <Trash2 className="h-4 w-4" /> Elimina la classe {classeAttiva}
                </Button>
              )}
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Cognome</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead>Classe</TableHead>
                    <TableHead>Codice fiscale</TableHead>
                    <TableHead>Nato a</TableHead>
                    <TableHead>Il</TableHead>
                    <TableHead className="w-28 text-right">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibili.map((a, i) => (
                    <TableRow key={a.id}>
                      <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="font-medium">{a.last_name}</TableCell>
                      <TableCell>{a.first_name}</TableCell>
                      <TableCell>{a.class_name}</TableCell>
                      <TableCell className="font-mono text-xs">{mostraCf ? a.fiscal_code : cfNascosto(a.fiscal_code)}</TableCell>
                      <TableCell>{a.birth_place ?? "—"}</TableCell>
                      <TableCell>{dataIt(a.birth_date)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" aria-label={`Modifica ${a.last_name} ${a.first_name}`} onClick={() => setScheda({ alunno: a })}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Elimina ${a.last_name} ${a.first_name}`} onClick={() => chiediUno(a)}><Trash2 className="h-4 w-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {visibili.length === 0 && !lista.isLoading && (
                    <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Nessun alunno trovato.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="mt-3"><Button variant="outline" size="sm" onClick={() => setScheda({ alunno: null })}><Plus className="h-4 w-4" /> Aggiungi alunno</Button></div>

            <section className="mt-12 rounded-2xl border border-destructive/40 p-5" aria-labelledby="nuovo-anno">
              <h2 id="nuovo-anno" className="text-lg font-bold">Nuovo anno scolastico</h2>
              <p className="mt-1 text-sm text-muted-foreground">Ogni anno le classi cambiano nome: carica il nuovo elenco Excel (resta separato per anno) e, quando non ti serve più, cancella l'anno vecchio.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="outline" className="text-destructive" onClick={chiediAnno} disabled={alunni.length === 0}><Trash2 className="h-4 w-4" /> Cancella tutto l'anno {anno}</Button>
                <Button variant="outline" className="text-destructive" onClick={chiediTutto}><Trash2 className="h-4 w-4" /> Cancella tutta l'anagrafica</Button>
              </div>
            </section>
          </>
        )}
      </div>

      <ImportaAlunni open={importOpen} onOpenChange={setImportOpen} onImportato={(a) => { setAnnoScelto(a); setClasse(""); void aggiorna(qc); }} />
      {scheda && (
        <SchedaAlunno
          key={scheda.alunno?.id ?? "nuovo"}
          alunno={scheda.alunno}
          anno={anno}
          classi={classi.map(([c]) => c)}
          onClose={() => setScheda(null)}
          onSalvato={(a) => { setScheda(null); setAnnoScelto(a); void aggiorna(qc); }}
        />
      )}
      <ConfermaForte conferma={conferma} onClose={() => setConferma(null)} />
    </main>
  );
}
