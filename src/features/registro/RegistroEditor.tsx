/* ==========================================================================
 * Titolo:         RegistroEditor.tsx
 * Revisione:      18
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/RegistroEditor.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Registro: anteprima modificabile e stampa.
 * Modifiche:      Chiede dove memorizzare un argomento modificato.
 *                 08: riquadro «Aggiunti» nel foglio assenti.
 *                 09: spunte per allegare riepilogo e schede del test.
 *                 10: anche il gradimento si sceglie con due spunte.
 *                 11: numero di pagina in basso a destra.
 *                 12: sezioni 7 e 8 per gli allegati, nell'ordine dell'indice.
 *                 13: nota e Verbali secondo il test (70%), recupero, data del corso.
 *                 14: la mappa aula riceve le righe del Registro per i numeri di posizione.
 *                 15: apre subito la finestra Attestati quando richiesto dalla Regia.
 *                 31/12/2026: firma del formatore su copertina e Verbali, chiesta alla prima stampa.
 *                 17: stessa firma nei riquadri orari con argomenti spuntati.
 *                 18: nome PDF REGISTRO, REGISTRO-VERBALI o FASCICOLO secondo le spunte.
 * ========================================================================== */
import { FinestraFirma } from "@/features/firma/FinestraFirma";
import { useFirmaStampa } from "@/features/firma/use-firma-stampa";
import { riepilogoTest } from "./superamento";
import { conAllegati } from "./allegati";
import { confermaStampa, conTestFinale } from "./avviso-stampa";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Award, FileDown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FinestraAttestati } from "@/features/attestati";
import type { Emessi } from "@/features/attestati/emissione";
import { Button } from "@/components/ui/button";
import type { Occupant } from "@/features/presenze/aula";
import { PaginaArgomenti, PaginaCopertina } from "./PaginaCopertina";
import { chiaveArgomento, ELENCO_ARGOMENTI } from "./argomenti";
import { PannelloRegistro } from "./PannelloRegistro";
import type { Registro } from "./use-registro";
import type { Iscritto } from "./ordine";
import type { SchedaAnagrafica } from "./controllo";
import { PaginaAssenti } from "./PaginaAssenti";
import { usePagineGradimento, type SceltaStampa } from "@/features/gradimento/pagine";
import { sessionDateLabel } from "./registro";
import { useTestCorso, type SceltaTest } from "./test-pagine";
import { PaginaElenco, PaginaOre } from "./PaginaRegistro";
import { RegistroDocumento } from "./RegistroDocumento";
import {
  CORSI,
  MAX_ALUNNI,
  sincronizzaArgomenti,
  rimuoviArgomentoExtra,
  type Blocco,
  type DatiRegistro,
} from "./corsi";
import { NUMERI_PAGINA_CSS, REGISTRO_PRINT_A4_CSS } from "./registro";
import { pagineVerbali } from "./pagine-verbali";
import { conteggiVerbali, FASCICOLO_PRINT_CSS, nomeFileRegistro, type DatiVerbali } from "./verbali";

const ZOOM = [0.5, 0.75, 1] as const;

export type DatiAula = {
  code: string;
  title: string | null;
  classeCorso?: string | undefined;
  createdAt: string;
  dataCorso?: string;
  hidden: readonly string[];
  people: readonly Occupant[];
};

export function RegistroEditor({
  iniziale,
  aule,
  gradimentoId,
  onIndietro,
  registro,
  riserva,
  anagrafica,
  classeCorso,
  verbali,
  sedute,
  apriAttestati,
}: {
  /** Id di tutte le sedute del corso (per le consegne del test negli Attestati). */
  sedute: readonly string[];
  /** Se presente, i Verbali stanno nella stessa schermata e nello stesso PDF. */
  verbali?: DatiVerbali | null;
  anagrafica: readonly SchedaAnagrafica[];
  classeCorso: string;
  registro: Registro;
  /** Elenco di classe, usato solo se non ci sono Partecipanti. */
  riserva: Iscritto[];
  iniziale: DatiRegistro;
  /** Una mappa aula per seduta (1 per il Base, 2 per lo Specifico). */
  aule: readonly DatiAula[];
  /** Seduta di cui allegare il gradimento (la seconda per lo Specifico). */
  gradimentoId?: string | undefined;
  /** Se vero, apre subito la finestra Attestati appena il Registro è pronto. */
  apriAttestati?: boolean | undefined;
  onIndietro: () => void;
}) {
  const [sceltaGradimento, setSceltaGradimento] = useState<SceltaStampa>({ sintesi: false, schede: false });
  const ultima = aule.at(-1);
  const gradimento = usePagineGradimento(gradimentoId, { code: ultima?.code ?? "", classe: ultima?.classeCorso, kind: iniziale.kind, data: ultima ? (ultima.dataCorso || sessionDateLabel(ultima.createdAt)) : "" }, sceltaGradimento);
  const [dati, setDati] = useState<DatiRegistro>(iniziale);
  const [sceltaTest, setSceltaTest] = useState<SceltaTest>({ riepilogo: false, schede: false });
  const test = useTestCorso(sedute, aule.map((a) => ({ code: a.code, classe: a.classeCorso, data: a.dataCorso || sessionDateLabel(a.createdAt) })), iniziale.kind, sceltaTest);
  const [zoom, setZoom] = useState<number>(0.75);
  const def = CORSI[dati.kind];
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attestatiAperti, setAttestatiAperti] = useState(false);
  const apertoAutomatico = useRef(false);
  const firma = useFirmaStampa(sedute[0]);
  useEffect(() => {
    if (!apriAttestati || apertoAutomatico.current || !registro.pronto) return;
    apertoAutomatico.current = true;
    setAttestatiAperti(true);
  }, [apriAttestati, registro.pronto]);
  // Serializza gli aggiornamenti: il testo più recente non può essere sovrascritto da una richiesta precedente.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const unsaved = useRef(new Map<string, string>());
  const blocked = pending > 0 || failed || busy;
  useEffect(() => {
    if (!blocked) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [blocked]);
  const salvaTesto = (id: string, text: string) => {
    unsaved.current.set(id, text);
    setPending((n) => n + 1);
    queue.current = queue.current.then(async () => {
      try {
        const { data, error } = await supabase.from("course_extra_topics").update({ text }).eq("id", id).select("id");
        if (error || data?.length !== 1) throw new Error("Salvataggio non riuscito");
        if (unsaved.current.get(id) === text) unsaved.current.delete(id);
      } catch {
        toast.error("Argomento non salvato: premi Riprova salvataggio prima di uscire.");
      } finally {
        setFailed(unsaved.current.size > 0);
        setPending((n) => n - 1);
      }
    });
  };

  // Argomenti: un testo cambiato resta "da decidere" finché non scegli dove memorizzarlo.
  const [accettati, setAccettati] = useState(() => new Map(iniziale.argomenti.map((a) => [chiaveArgomento(iniziale.kind, a), a.testo])));
  const nuovi = useRef(new Set<string>());
  const daDecidereTesti = new Set(dati.argomenti.filter((a) => {
    const prima = accettati.get(chiaveArgomento(dati.kind, a));
    return prima !== undefined && prima !== a.testo;
  }).map((a) => a.n));
  const memorizza = async (n: number, perTutti: boolean) => {
    const a = dati.argomenti.find((x) => x.n === n);
    if (!a) return;
    const k = chiaveArgomento(dati.kind, a);
    if (perTutti && a.extraId) salvaTesto(a.extraId, a.testo);
    if (perTutti && !a.extraId) {
      const { error } = await supabase.from("course_topic_texts").upsert({ course_kind: dati.kind, base_text: k, text: a.testo }, { onConflict: "owner_id,course_kind,base_text" });
      if (error) { toast.error("Non memorizzato per i prossimi: controlla di aver eseguito argomenti_testi.sql."); return; }
    }
    await registro.salva({ testiArgomenti: { ...registro.s.testiArgomenti, [k]: a.testo } });
    setAccettati((m) => new Map(m).set(k, a.testo));
  };
  const annullaTesto = (n: number) =>
    setDati((d) => ({ ...d, argomenti: d.argomenti.map((a) => (a.n === n ? { ...a, testo: accettati.get(chiaveArgomento(d.kind, a)) ?? a.testo } : a)) }));

  const calc = registro.calcola(riserva, anagrafica, classeCorso);
  const omonimi = calc.omonimiAperti;
  const evidenziate = new Set(omonimi.flatMap((o) => o.posti));
  const prove = test.persone ? riepilogoTest(calc.righe, calc.esiti, test.persone, registro.s.recupero) : undefined;
  // Righe, asterischi e assenti vengono sempre dalle spunte; il resto è quello scritto qui.
  const vista: DatiRegistro = {
    ...dati,
    // La nota segue il Registro e i test.
    esito: !prove ? "" : prove.nonInRegola.length ? "alcuni" : "tutti",
    esitoNomi: prove?.nonInRegola.join("; ") ?? "",
    blocchi: conTestFinale(dati.blocchi),
    righe: calc.righe.slice(0, MAX_ALUNNI).map((r, i) => ({ nome: r.nome, classe: r.classe && r.classe !== dati.classe ? r.classe : null, asterisco: calc.esiti[i]!.asterisco })),
    assenti: calc.assenti.map((a) => a.join("\n")),
    // Senza un elenco di iscritti non ha senso parlare di aggiunti.
    aggiunti: calc.righe.some((r) => r.iscritto)
      ? calc.righe.slice(0, MAX_ALUNNI).flatMap((r, i) => (r.iscritto ? [] : [`${i + 1}. ${r.nome} ${r.classe ?? dati.classe}${dati.nSedute > 1 ? ` (dalla seduta ${r.giorno + 1})` : ""}`]))
      : [],
  };
  const spunta = (i: number, g: number, k: number) => {
    const key = calc.righe[i]!.key;
    const ore = calc.esiti[i]!.ore[g]!.map((v, n) => (n === k ? !v : v));
    void registro.salva({ ore: { ...registro.s.ore, [key]: { ...registro.s.ore?.[key], [g]: ore } } });
  };
  // Ore, argomenti ed esiti restano salvati: serviranno per gli attestati.
  const attestati = calc.righe.map((r, i) => {
    const e = calc.esiti[i]!;
    const numeri = new Set(dati.blocchi.filter((_, b) => e.giorniRiconosciuti[dati.blocchi[b]!.seduta ?? 0]).flatMap((b) => b.argomenti));
    return { nome: r.nome, classe: r.classe ?? dati.classe, cf: r.cf ?? null, esito: e.esito, ore: e.oreRiconosciute, argomenti: dati.argomenti.filter((a) => numeri.has(a.n)).map((a) => a.testo) };
  });
  const daSalvare = JSON.stringify({ blocchi: dati.blocchi, attestati, elencoArgomenti: ELENCO_ARGOMENTI });
  useEffect(() => {
    const t = setTimeout(() => void registro.salva(JSON.parse(daSalvare)), 800);
    return () => clearTimeout(t);
  }, [daSalvare]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<DatiRegistro>) => setDati((d) => ({ ...d, ...p }));
  const setBlocco = (i: number, p: Partial<Blocco>) =>
    setDati((d) => {
      const blocchi = d.blocchi.map((b, k) => (k === i ? { ...b, ...p } : b));
      // Gli argomenti spuntati nelle ore si spuntano da soli anche nell'elenco degli argomenti.
      return { ...d, blocchi, argomenti: sincronizzaArgomenti(d.argomenti, blocchi) };
    });
  const setArgomento = (n: number, p: { testo?: string }) => {
    const arg = dati.argomenti.find((a) => a.n === n);
    if (!arg || p.testo === undefined) return;
    const testo = p.testo.slice(0, 500);
    setDati((d) => ({ ...d, argomenti: d.argomenti.map((a) => (a.n === n ? { ...a, testo } : a)) }));
    // Un argomento appena aggiunto si salva mentre lo scrivi, come sempre.
    if (arg.extraId && nuovi.current.has(arg.extraId)) salvaTesto(arg.extraId, testo);
  };
  const aggiungiArgomento = async () => {
    if (blocked) return;
    setBusy(true);
    try {
      const { data: last, error: readError } = await supabase.from("course_extra_topics").select("sort_order").eq("course_kind", dati.kind).order("sort_order", { ascending: false }).limit(1);
      if (readError) throw readError;
      const { data, error } = await supabase.from("course_extra_topics")
        .insert({ course_kind: dati.kind, sort_order: (last?.[0]?.sort_order ?? 0) + 1, text: "" }).select("id, text").single();
      if (error || !data) throw error;
      nuovi.current.add(data.id);
      setDati((d) => ({ ...d, argomenti: [...d.argomenti, { n: d.argomenti.length + 1, testo: data.text, trattato: false, extraId: data.id }] }));
    } catch { toast.error("Non è stato possibile aggiungere l’argomento: riprova."); }
    finally { setBusy(false); }
  };
  const rimuoviArgomento = async (n: number) => {
    const arg = dati.argomenti.find((a) => a.n === n);
    if (blocked || !arg?.extraId || !window.confirm(`Rimuovere l’argomento ${n} anche dai prossimi registri di questo tipo di corso?`)) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.from("course_extra_topics").delete().eq("id", arg.extraId).select("id");
      if (error || data?.length !== 1) throw error;
      setDati((d) => rimuoviArgomentoExtra(d, n));
    } catch { toast.error("Non è stato possibile rimuovere l’argomento: riprova."); }
    finally { setBusy(false); }
  };

  const [modificheVerbali, setModificheVerbali] = useState<Partial<DatiVerbali>>({});
  // I numeri seguono le spunte; ciò che scrivi a mano prevale.
  const datiVerbali = verbali ? { ...verbali, ...conteggiVerbali(calc.esiti), ...(prove ? { superati: String(prove.superati) } : {}), ...modificheVerbali } : null;
  const daDecidere = verbali ? calc.esiti.filter((e) => e.esito === "da_decidere").length : 0;
  const bloccoStampa = omonimi.length > 0 || daDecidere > 0;
  const creaPdf = () => {
    const avvisi = [
      ...(prove?.mancanti.length ? [`test non registrato: ${prove.mancanti.join("; ")}`] : []),
      ...(prove?.daInterrogare.length ? [`da interrogare: ${prove.daInterrogare.join("; ")}`] : []),
    ];
    if (!confermaStampa(vista, avvisi)) return;
    firma.richiedi(stampaRegistro);
  };
  const stampaRegistro = () => {
    const prima = document.title;
    // Il prefisso dell'anno è lo stesso del codice sessione.
    const anno = /^\d{2}-\d{2}_/.exec(ultima?.code ?? "")?.[0] ?? "";
    document.title = nomeFileRegistro(
      datiVerbali ?? { prefisso: anno, codiceCorso: dati.codice, classe: dati.classe },
      [
        test.disponibile && sceltaTest.riepilogo,
        test.disponibile && sceltaTest.schede,
        gradimento.disponibile && sceltaGradimento.sintesi,
        gradimento.disponibile && sceltaGradimento.schede,
      ],
      !!datiVerbali,
    );
    window.print();
    document.title = prima;
  };

  const fogli = dati.oreSedute.length;
  const parti = Array.from({ length: fogli }, (_, k) => k);
  const pagine: { chiave: string; nome: string; corpo: React.ReactNode; libera?: boolean; orizzontale?: boolean }[] = [
    {
      chiave: "cop",
      nome: "Copertina (pagina 1)",
      corpo: <PaginaCopertina dati={vista} set={set} firmaDocenteImg={firma.firma} />,
    },
    ...parti.flatMap((k) => [
      {
        chiave: `e${k}`,
        nome: fogli > 1 ? `Registro, parte ${k + 1}: elenco alunni` : "Registro: elenco alunni",
        corpo: <PaginaElenco dati={vista} parte={k} set={set} spunte={calc.esiti.map((e) => e.ore)} onSpunta={spunta} evidenzia={evidenziate} />,
      },
      {
        chiave: `o${k}`,
        nome: fogli > 1 ? `Registro, parte ${k + 1}: ore di lezione` : "Registro: ore di lezione",
        corpo: <PaginaOre dati={vista} parte={k} set={set} setBlocco={setBlocco} firmaDocenteImg={firma.firma} />,
      },
    ]),
    {
      chiave: "arg",
      nome: "Argomenti del corso (ultima pagina del registro)",
      corpo: <PaginaArgomenti daDecidere={daDecidereTesti} onMemorizza={(n, tutti) => void memorizza(n, tutti)} onAnnullaTesto={annullaTesto} dati={vista} set={set} setArgomento={setArgomento} onAggiungiArgomento={() => void aggiungiArgomento()} onRimuoviArgomento={(n) => void rimuoviArgomento(n)} busy={blocked} />,
    },
    ...aule.map((aula, k) => ({
      chiave: `aula${k}`,
      nome: aule.length > 1 ? `Mappa aula, seduta ${k + 1} (come rilevata in Presenze)` : "Mappa aula con cattedra e alunni (come rilevata in Presenze)",
      libera: true,
      corpo: (
        <RegistroDocumento
          a4
          corso={{ kind: dati.kind, titolo: dati.titoloCorso, sottotitolo: dati.sottotitolo, accordo: dati.accordo }}
          code={aula.code}
          title={aula.title}
          classeCorso={aula.classeCorso}
          createdAt={aula.createdAt}
          dataCorso={aula.dataCorso}
          hidden={aula.hidden}
          people={aula.people}
          righe={calc.righe}
          withNotes={false}
        />
      ),
    })),
    ...(vista.nSedute > 1 || vista.assenti.some((a) => a.trim()) || vista.aggiunti?.length
      ? [{ chiave: "assenti", nome: "Foglio assenti (in aggiunta)", corpo: <PaginaAssenti dati={vista} set={set} /> }]
      : []),
    ...conAllegati(
      datiVerbali ? pagineVerbali(datiVerbali, (p) => setModificheVerbali((m) => ({ ...m, ...p })), firma.firma).map((p) => ({ ...p, chiave: `verbali-${p.chiave}` })) : [],
      gradimento.pagine,
      test.pagine,
    ),
  ];

  return (
    <main className="min-h-screen bg-muted/40">
      <style>{(verbali ? FASCICOLO_PRINT_CSS : REGISTRO_PRINT_A4_CSS) + NUMERI_PAGINA_CSS}</style>
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background px-6 py-3 print:hidden">
        <Button variant="secondary" disabled={blocked} onClick={onIndietro}>
          <ArrowLeft className="h-4 w-4" /> Cambia corso
        </Button>
        <div className="min-w-0">
          <p className="font-semibold">
            {verbali ? "Registro + Verbali · " : ""}{def.scelta} · {dati.classe}
          </p>
          <p className="text-xs text-muted-foreground">
            Clicca sui testi per modificarli. Per il PDF: “Salva come PDF”, carta A4, verticale,
            margini predefiniti, senza intestazioni e piè di pagina.
          </p>
        </div>
        <p role="status" className="text-xs print:hidden">{pending > 0 || busy ? "Salvataggio argomenti…" : failed ? "Argomenti non salvati" : "Argomenti aggiuntivi salvati"}</p>
        {failed && pending === 0 && <Button variant="outline" onClick={() => { for (const [id, text] of unsaved.current) salvaTesto(id, text); }}>Riprova salvataggio</Button>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {ZOOM.map((z) => (
            <Button
              key={z}
              size="sm"
              variant={zoom === z ? "default" : "outline"}
              aria-pressed={zoom === z}
              onClick={() => setZoom(z)}
            >
              {Math.round(z * 100)}%
            </Button>
          ))}
          {([["riepilogo", "Riepilogo test"], ["schede", "Schede test"]] as const).map(([k, etichetta]) => (
            <label key={k} className={`flex items-center gap-1.5 text-sm ${test.disponibile ? "" : "text-muted-foreground"}`}>
              <input type="checkbox" disabled={!test.disponibile} checked={test.disponibile && sceltaTest[k]} onChange={(e) => setSceltaTest((s) => ({ ...s, [k]: e.target.checked }))} />
              {etichetta}
            </label>
          ))}
          {test.nota && <span role="status" className="max-w-56 text-xs text-muted-foreground">{test.nota}</span>}
          {([["sintesi", "Riepilogo gradimento"], ["schede", "Schede gradimento"]] as const).map(([k, etichetta]) => (
            <label key={k} className={`flex items-center gap-1.5 text-sm ${gradimento.disponibile ? "" : "text-muted-foreground"}`}>
              <input type="checkbox" disabled={!gradimento.disponibile} checked={gradimento.disponibile && sceltaGradimento[k]} onChange={(e) => setSceltaGradimento((s) => ({ ...s, [k]: e.target.checked }))} />
              {etichetta}
            </label>
          ))}
          {gradimento.nota && <span role="status" className="max-w-56 text-xs text-muted-foreground">{gradimento.nota}</span>}
          <Button variant="outline" disabled={blocked || !registro.pronto} onClick={() => setAttestatiAperti(true)}>
            <Award className="h-4 w-4" /> Attestati
          </Button>
          <Button variant="ghost" onClick={firma.apri}>
            {firma.firma ? "Sostituisci firma" : "Firma del formatore"}
          </Button>
          <Button disabled={blocked || bloccoStampa || !prove || test.inAttesa || gradimento.inAttesa} onClick={creaPdf}>
            <FileDown className="h-4 w-4" /> {verbali ? "Crea PDF unico (A4)" : "Crea PDF (A4)"}
          </Button>
        </div>
      </header>
      <FinestraFirma {...firma.finestra} />
      <FinestraAttestati recupero={registro.s.recupero} aperta={attestatiAperti} onChiudi={() => setAttestatiAperti(false)} dati={vista} calc={calc} anagrafica={anagrafica} classeCorso={classeCorso} sedute={sedute}
        prefisso={/^\d{2}-\d{2}_/.exec(ultima?.code ?? "")?.[0] ?? ""}
        emessi={(registro.s.emessi ?? {}) as Emessi} immagini={registro.s.intestazioniEmesse ?? {}} onSalva={registro.salva} />
      <PannelloRegistro righe={calc.righe} esiti={calc.esiti} svolti={calc.svolti} s={registro.s}
        onConferma={() => void registro.salva({ confermati: (registro.s.confermati ?? 0) + 1, righe: calc.base })}
        onRevoca={() => void registro.salva({ confermati: (registro.s.confermati ?? 1) - 1 })}
        onEsito={(esiti) => void registro.salva({ esiti })}
        prove={prove} onRecupero={(key, r) => void registro.salva({ recupero: { ...registro.s.recupero, [key]: r } })} />
      {calc.righe.length > MAX_ALUNNI && (
        <p role="alert" className="border-b bg-warning/20 px-6 py-2 text-sm print:hidden">
          Gli alunni registrati sono {calc.righe.length}: il registro ne contiene al massimo {MAX_ALUNNI}
          , sono stati inseriti i primi {MAX_ALUNNI} in elenco.
        </p>
      )}
      {omonimi.length > 0 && (
        <>
          <div role="alert" className="border-b bg-warning/20 px-6 py-2 text-sm print:hidden">
            <b>Stampa bloccata, omonimi da risolvere.</b> Scegli la persona in Regia o spunta le ore di chi era presente:{" "}
            {omonimi.map((o) => `${o.nome} (righe ${o.posti.map((i) => i + 1).join(", ")})`).join("; ")}.
            Se per un nome c’è una sola riga, revoca i giorni confermati.
          </div>
          <p className="hidden p-8 print:block">Stampa bloccata: ci sono omonimi da risolvere nel Registro.</p>
        </>
      )}
      {daDecidere > 0 && (
        <>
          <p role="alert" className="border-b bg-warning/20 px-6 py-2 text-sm print:hidden">
            <b>Stampa bloccata:</b> per i Verbali devi prima decidere l’esito di {daDecidere} {daDecidere === 1 ? "persona" : "persone"}.
          </p>
          {!omonimi.length && <p className="hidden p-8 print:block">Stampa bloccata: ci sono esiti da decidere nel Registro.</p>}
        </>
      )}
      <div className={`px-6 py-6 print:p-0 ${bloccoStampa ? "print:hidden" : ""}`}>
        {pagine.map((p, i) => (
          <div key={p.chiave} className="mb-6 print:mb-0">
            <p className="mb-1 text-xs text-muted-foreground print:hidden">{p.nome}</p>
            <div className="registro-wrap w-fit shadow-md" style={{ zoom }}>
              <div
                className={[
                  p.libera
                    ? "pagina-libera w-[210mm] bg-white text-black"
                    : `registro-pagina overflow-hidden bg-white text-black ${p.orizzontale ? "orizzontale h-[210mm] w-[297mm]" : "h-[297mm] w-[210mm]"}`,
                  verbali && i === pagine.length - 1 ? "ultima-stampa" : "",
                ].join(" ")}
              >
                {p.corpo}
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
