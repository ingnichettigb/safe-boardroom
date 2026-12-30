/* ==========================================================================
 * Titolo:         GestioneTest.tsx
 * Revisione:      06
 * Data revisione: 30/12/2026
 * Percorso:       src/features/test/gestione/GestioneTest.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Pagina del formatore: test e accesso al gradimento.
 * Modifiche:      Pulsante Crea PDF per tutte le domande attive della bozza, senza soluzioni o firme.
 *                 Precedente: Corso iniziale ricevuto dalla Regia test e selezione mantenuta nell'indirizzo.
 *                 Precedente: Chiudi diventa Indietro.
 *                 Precedente: Voce Gradimento nel menu.
 *                 Precedente: Pulsante Chiudi (avvisa se la bozza non è salvata).
 * ========================================================================== */
import { useEffect, useState } from "react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { tornaIndietro } from "@/components/TornaIndietro";
import { dbAccesso } from "../identita/db";
import { TEST } from "../index";
import { NOME_CORSO, type Kind } from "../tipi";
import { esporta, importa, type Voce } from "./excel";
import { GestioneGradimento } from "./GestioneGradimento";

const CORSI = Object.keys(NOME_CORSO) as Kind[];
const gestioneRoute = getRouteApi("/gestione-test");

export function GestioneTest() {
  const { user, loading } = useAuth();
  const search = gestioneRoute.useSearch();
  const navigate = gestioneRoute.useNavigate();
  const kind = CORSI.find((k) => k === search.kind) ?? "base";
  const [voci, setVoci] = useState<Voce[] | null>(null);
  const [quante, setQuante] = useState("");
  const [modificato, setModificato] = useState(false);
  const [creandoPdf, setCreandoPdf] = useState(false);
  const [gradimento, setGradimento] = useState(() => search.g !== undefined);

  useEffect(() => {
    if (!user) return;
    let attivo = true;
    setVoci(null);
    void (async () => {
      const { data, error } = await dbAccesso().from("test_bank").select("draft, draw").eq("kind", kind).maybeSingle();
      if (error) return void toast.error("Archivio non disponibile: esegui docs/sql/test_gestione.sql.");
      let bozza = data?.draft as Voce[] | undefined;
      if (!bozza) {
        const chiave = await dbAccesso().rpc("get_test_key", { _kind: kind });
        const k = (chiave.data ?? []) as number[];
        bozza = TEST[kind].map((d, i) => ({ testo: d.testo, opzioni: [...d.opzioni], esatta: k[i] ?? 0, attiva: true }));
      }
      if (!attivo) return;
      setVoci(bozza);
      setQuante(data?.draw ? String(data.draw) : "");
      setModificato(false);
    })();
    return () => { attivo = false; };
  }, [kind, user]);

  if (loading) return <div className="min-h-screen bg-background" />;
  if (!user) return <p className="p-8">Accesso richiesto. <Link to="/" className="underline">Vai alla regia</Link></p>;

  const attive = voci?.filter((v) => v.attiva).length ?? 0;
  const cambia = (nuove: Voce[]) => { setVoci(nuove); setModificato(true); };
  const una = (i: number, patch: Partial<Voce>) => cambia(voci!.map((v, n) => (n === i ? { ...v, ...patch } : v)));
  const chiudi = () => {
    if (modificato && !window.confirm("Chiudere senza salvare la bozza?")) return;
    tornaIndietro();
  };
  const salva = async () => {
    const { error } = await dbAccesso().from("test_bank").upsert({ owner_id: user.id, kind, draft: voci, draw: Number(quante) || null });
    if (error) toast.error("Bozza non salvata.");
    else setModificato(false);
    return !error;
  };
  const pubblica = async () => {
    if (!window.confirm(`Pubblicare il test ${NOME_CORSO[kind]}? Vale dalla prossima apertura.`) || !(await salva())) return;
    const { error } = await dbAccesso().rpc("publish_test", { _kind: kind });
    if (error) toast.error(error.message.includes("COUNT") ? "Numero di domande da estrarre non valido." : "Controlla: ogni domanda attiva vuole testo, risposte piene e quella esatta.");
    else toast.success("Test pubblicato.");
  };
  const carica = async (file: File) => {
    const nuove = await importa(file).catch(() => []);
    if (!nuove.length) return void toast.error("Nessuna domanda letta: usa le colonne del file esportato.");
    if (window.confirm(`Sostituire la bozza con ${nuove.length} domande del file?`)) cambia(nuove);
  };
  const creaPdf = async () => {
    const domande = (voci ?? []).filter((v) => v.attiva).map((v) => ({ testo: v.testo, opzioni: [...v.opzioni] }));
    if (!domande.length || creandoPdf) return;
    if (domande.some((d) => !d.testo.trim() || d.opzioni.some((o) => !o.trim()))) {
      toast.error("Completa il testo e le risposte delle domande attive prima di creare il PDF.");
      return;
    }
    setCreandoPdf(true);
    try {
      const { scaricaPdfBianco } = await import("../pdf-bianco");
      await scaricaPdfBianco(
        { kind, info: NOME_CORSO[kind], domande, versione: null },
        `${kind}_test_bianco`,
      );
    } catch {
      toast.error("PDF non creato: riprova.");
    } finally {
      setCreandoPdf(false);
    }
  };

  if (gradimento)
    return (
      <GestioneGradimento userId={user.id} onTest={() => setGradimento(false)}
        onChiudi={() => tornaIndietro()} />
    );

  return (
    <main className="min-h-screen bg-background px-6 py-4">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background py-3">
        <Button variant="outline" onClick={chiudi}>← Indietro</Button>
        <h1 className="text-xl font-bold">Gestione test</h1>
        <select aria-label="Corso" className="rounded-md border bg-card p-2" value={kind}
          onChange={(e) => {
            if (modificato && !window.confirm("Lasciare senza salvare?")) return;
            if (e.target.value === "gradimento") { setModificato(false); setGradimento(true); }
            else void navigate({ search: (prev) => ({ ...prev, kind: e.target.value }) });
          }}>
          {CORSI.map((k) => <option key={k} value={k}>{NOME_CORSO[k]}</option>)}
          <option value="gradimento">Gradimento</option>
        </select>
        <label className="text-sm">Domande da estrarre
          <Input type="number" min={1} className="ml-2 inline-block w-24" placeholder="tutte" value={quante} onChange={(e) => { setQuante(e.target.value); setModificato(true); }} />
        </label>
        <span className="text-sm">attive {attive}</span>
        <Button variant="secondary" disabled={!voci} onClick={() => void salva().then((ok) => ok && toast.success("Bozza salvata."))}>Salva bozza{modificato && " *"}</Button>
        <Button disabled={!voci} onClick={() => void pubblica()}>Pubblica</Button>
        <Button variant="outline" disabled={!attive || creandoPdf} onClick={() => void creaPdf()}>{creandoPdf ? "Creazione PDF…" : "Crea PDF"}</Button>
        <Button variant="outline" disabled={!voci} onClick={() => esporta(voci!, kind)}>Esporta Excel</Button>
        <label className="cursor-pointer rounded-md border px-3 py-2 text-sm font-medium">Importa Excel
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void carica(f); e.target.value = ""; }} />
        </label>
      </header>
      {!voci && <p className="mt-4">Caricamento…</p>}
      <div className="max-w-3xl">
        {voci?.map((v, i) => (
          <fieldset key={i} className={`mt-4 rounded-xl border p-3 ${v.attiva ? "" : "opacity-50"}`}>
            <legend className="px-1 font-semibold">Domanda {i + 1}</legend>
            <Input aria-label="Testo" value={v.testo} onChange={(e) => una(i, { testo: e.target.value })} />
            {v.opzioni.map((o, n) => (
              <div key={n} className="mt-2 flex items-center gap-2">
                <input type="radio" name={`ok${i}`} aria-label="Risposta esatta" checked={v.esatta === n + 1} onChange={() => una(i, { esatta: n + 1 })} />
                <Input className={v.esatta === n + 1 ? "border-success" : ""} value={o} onChange={(e) => una(i, { opzioni: v.opzioni.map((x, m) => (m === n ? e.target.value : x)) })} />
              </div>
            ))}
            <div className="mt-2 flex flex-wrap gap-2">
              {v.opzioni.length < 4
                ? <Button size="sm" variant="ghost" onClick={() => una(i, { opzioni: [...v.opzioni, ""] })}>Aggiungi 4ª risposta</Button>
                : <Button size="sm" variant="ghost" onClick={() => una(i, { opzioni: v.opzioni.slice(0, 3), esatta: v.esatta === 4 ? 0 : v.esatta })}>Togli 4ª risposta</Button>}
              <Button size="sm" variant="ghost" onClick={() => una(i, { attiva: !v.attiva })}>{v.attiva ? "Disattiva" : "Riattiva"}</Button>
            </div>
          </fieldset>
        ))}
        {voci && <Button className="my-4" variant="secondary" onClick={() => cambia([...voci, { testo: "", opzioni: ["", "", ""], esatta: 0, attiva: true }])}>Nuova domanda</Button>}
      </div>
    </main>
  );
}
