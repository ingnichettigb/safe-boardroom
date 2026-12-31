/* ==========================================================================
 * Titolo:         RegistroPage.tsx
 * Revisione:      15
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/RegistroPage.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Mostra DataCorsoStato anche nel Registro per chiedere
 *                 conferma se data prevista e presenze non coincidono.
 *                 14: Testi degli argomenti memorizzati e spunte adeguate al nuovo elenco.
 *                 29/12/2026: la data svolta vale in tutto il fascicolo.
 *                 12: la Mappa aula riceve le righe del Registro per i numeri di posizione.
 *                 13: con ?attestati=1 apre subito il Registro e la finestra Attestati.
 *                 31/12/2026: passa la seduta ai Verbali per la firma.
 * ========================================================================== */
import { prefissoAnno } from "@/features/alunni/anagrafica";
import { campiRegistro, campiVerbali, valida } from "@/features/scuola/dati";
import { useVersioni } from "@/features/scuola/db";
import { dataIt } from "@/features/date-previste/testo/testo";
import { dataSedutaDocumento, periodoCorso } from "@/features/date-previste/effettive/dataCorso";
import { DatePreviste } from "@/features/date-previste/dialogo/DatePreviste";
import { DataCorsoStato } from "@/features/date-previste/svolto/DataCorsoStato";
import { leggiTutti } from "@/features/alunni/lettura/leggiTutti";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { classCourseLabel, cleanClassCourse, type Session } from "@/lib/safeboard";
import { alunniDellaClasse, annoPredefinito, chiaveNome } from "@/features/alunni/anagrafica";
import { stessaClasse } from "@/features/presenze/aula";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { soloPresenti } from "@/features/presenze/stato/azioni";
import { useRegistro } from "./use-registro";
import type { Alunno } from "@/features/alunni/dati";
import { controlla, riservaClasse } from "./controllo";
import { ControlloAnagrafica } from "./ControlloAnagrafica";
import { useCollegamenti } from "@/features/presenze/identita/collegamenti";
import type { Iscritto } from "./ordine";
import { useOccupants, useRoom } from "@/features/presenze/use-presenze";
import { RegistroAula } from "./RegistroAula";
import { RegistroEditor, type DatiAula } from "./RegistroEditor";
import { VerbaliEditor } from "./VerbaliEditor";
import { SceltaCorso } from "./SceltaCorso";
import { adeguaBlocchi, applicaTesti } from "./argomenti";
import { CORSI, oreSedute, statoIniziale, sincronizzaArgomenti, type CorsoKind, type DatiRegistro } from "./corsi";
import { codiceRegistro, sessionDateLabel, sortOccupantsByName } from "./registro";
import { righeAssenti, unisciPresenze } from "./sedute";
import { ORDINALI, seduteDelCorso, useSeduteCollegate } from "./use-sedute";
import { conteggiVerbali, statoInizialeVerbali, type DatiVerbali } from "./verbali";

type Vista = "scelta" | "registro" | "verbali" | "aula";
type ParamsStato = Parameters<typeof statoIniziale>[0];

/** Apertura sospesa finché il formatore guarda i nominativi da sistemare. */
type Attesa = {
  tipo: "registro" | "verbali" | "fascicolo";
  kind: CorsoKind;
  tutta: boolean;
  anno: string;
  p: { cc: { class_name: string; course_code: string }; classi: (string | null)[]; date: string[]; u: ReturnType<typeof unisciPresenze>; roster: Alunno[] };
};

export function RegistroPage({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const session = useSessionByCode(code);
  const s = session.data;
  const qc = useQueryClient();
  const owner = !!user && s?.owner_id === user.id;
  const multi = seduteDelCorso(s?.course_kind) > 1;
  const sedute = useSeduteCollegate(s);
  // Una sessione per seduta, ognuna con la sua mappa aula e le sue presenze (al massimo tre).
  const collegate: Session[] = !s ? [] : !multi ? [s] : (sedute.data ?? ((s.sitting ?? 1) === 1 ? [s] : []));
  const prima: Session | undefined = collegate.find((x) => !multi || (x.sitting ?? 1) === 1);
  const id1 = owner ? collegate[0]?.id : undefined;
  const id2 = owner ? collegate[1]?.id : undefined;
  const id3 = owner ? collegate[2]?.id : undefined;
  const room1 = useRoom(id1);
  const occ1 = useOccupants(id1);
  const room2 = useRoom(id2);
  const occ2 = useOccupants(id2);
  const room3 = useRoom(id3);
  const occ3 = useOccupants(id3);
  const collegamenti = useCollegamenti([id1, id2, id3].filter((x): x is string => !!x));
  const [vista, setVista] = useState<Vista>("scelta");
  const versioni = useVersioni();
  const [iniziale, setIniziale] = useState<DatiRegistro | null>(null);
  const [inizialeVerbali, setInizialeVerbali] = useState<DatiVerbali | null>(null);
  const [riserva, setRiserva] = useState<Iscritto[]>([]);
  const [anagrafica, setAnagrafica] = useState<Alunno[]>([]);
  const [classeCorso, setClasseCorso] = useState("");
  const [verbaliAllegati, setVerbaliAllegati] = useState<DatiVerbali | null>(null);
  const [attesa, setAttesa] = useState<Attesa | null>(null);
  const corso = CORSI[s?.course_kind as CorsoKind] as (typeof CORSI)[CorsoKind] | undefined;
  const [kindScelto, setKindScelto] = useState<CorsoKind>("base");
  const def = corso ?? CORSI[kindScelto];
  const registro = useRegistro(owner ? prima?.id : undefined, collegate.map((x) => x.id), [occ1.data, occ2.data, occ3.data].slice(0, collegate.length).map((o) => soloPresenti(o ?? []).map((p) => ({ ...p, cf: collegamenti.mappa.get(p.id) ?? null }))), def.sedute, def.ore, oreSedute(def.kind, prima?.planned_times ?? []));
  const [apriAttestatiSubito, setApriAttestatiSubito] = useState(false);
  const avvioAttestatiFatto = useRef(false);
  const avviaAttestatiRef = useRef<(() => void) | null>(null);
  const caricamentoInCorso =
    loading ||
    session.isLoading ||
    !user ||
    !s ||
    s.owner_id !== user.id ||
    (multi && sedute.isPending) ||
    !prima ||
    (!!id1 && (room1.isPending || occ1.isPending)) ||
    (!!id2 && (room2.isPending || occ2.isPending)) ||
    (!!id3 && (room3.isPending || occ3.isPending));
  useEffect(() => {
    if (avvioAttestatiFatto.current || caricamentoInCorso) return;
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("attestati") !== "1") return;
    if (!registro.pronto || versioni.isPending) return;
    const avvia = avviaAttestatiRef.current;
    if (!avvia) return;
    avvioAttestatiFatto.current = true;
    avvia();
  }, [caricamentoInCorso, registro.pronto, versioni.isPending]);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!user || !s || s.owner_id !== user.id)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Sessione non disponibile o accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );
  const inAttesa = (id: string | undefined, a: { isPending: boolean }, b: { isPending: boolean }) => !!id && (a.isPending || b.isPending);
  if ((multi && sedute.isPending) || !prima || inAttesa(id1, room1, occ1) || inAttesa(id2, room2, occ2) || inAttesa(id3, room3, occ3)) return <div className="min-h-screen bg-background" />;

  const presenze = [soloPresenti(occ1.data ?? []), soloPresenti(occ2.data ?? []), soloPresenti(occ3.data ?? [])].slice(0, collegate.length);
  const nascosti = [room1, room2, room3].map((r) => r.data?.hidden_seats ?? []);
  // La seduta che stai guardando (per Verbali e Mappa aula): la sua mappa e i suoi presenti.
  const questa = Math.max(0, collegate.findIndex((x) => x.id === s.id));
  const hidden = nascosti[questa] ?? [];
  const people = presenze[questa] ?? [];
  const kindFisso: CorsoKind | null = s.course_kind && s.course_kind in CORSI ? (s.course_kind as CorsoKind) : null;

  // I Verbali contano i presenti della seduta aperta: vanno fatti dall'ultima.
  const nSeduteCorso = seduteDelCorso(s.course_kind);
  const verbaliDallaSedutaSbagliata = nSeduteCorso > 1 && (s.sitting ?? 1) < nSeduteCorso;
  const avvisoVerbali = `Sei nella ${ORDINALI[(s.sitting ?? 1) - 1]} seduta. Apri i Verbali dalla ${ORDINALI[nSeduteCorso - 1]}: il conteggio dei presenti si riferisce alla seduta aperta.`;

  const backToRegia = (e: React.MouseEvent) => {
    // Aperto dalla Regia in una scheda propria: chiudendola si torna alla Regia, ancora in funzione.
    if (window.opener && !window.opener.closed) { e.preventDefault(); window.close(); }
  };
  /** Salva classe, codice e anno sulle sessioni del corso e prepara i nomi (anagrafica Excel + presenti delle sedute) e il numero di iscritti. */
  const prepara = async (classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const cc = cleanClassCourse(classeIn, codiceIn);
    if (!cc) return null;
    // Classe e codice corso vivono sulla sessione: se li cambi qui, cambiano in tutte le sedute del corso.
    const ids = collegate.map((x) => x.id);
    const daSalvare = collegate.some((x) => cc.class_name !== x.class_name || cc.course_code !== x.course_code || anno !== x.school_year);
    if (daSalvare) {
      const { data, error } = await supabase.from("sessions").update({ ...cc, school_year: anno }).in("id", ids).select("id");
      if (error || data.length !== ids.length) { toast.error("Non è stato possibile salvare classe e codice corso: riprova."); return null; }
      void qc.invalidateQueries({ queryKey: ["session", code] });
      void qc.invalidateQueries({ queryKey: ["sedute-collegate"] });
    }
    // Anagrafica caricata da Excel (solo tua): i presenti trovati prendono il nome ufficiale COGNOME NOME.
    const nomiSedute = presenze.map((p) => sortOccupantsByName(p).map((o) => o.student_name));
    const roster: Alunno[] = await leggiTutti(anno).catch(() => {
      toast.error("Anagrafica alunni non disponibile: uso i nomi scritti dagli alunni.");
      return [];
    });
    const classeAnagrafica = alunniDellaClasse(roster, cc.class_name);
    const u = unisciPresenze(nomiSedute, classeAnagrafica, tuttaLaClasse);
    if (collegate.length < seduteDelCorso(s.course_kind)) toast.info("Non tutte le sedute sono state create: nel registro ci sono solo le presenze di quelle esistenti.");
    // Classe di ogni alunno (quella scritta in Presenze); chi non ne ha una prende la classe del corso.
    const perChiave = new Map<string, string | null>();
    for (const o of presenze.flat()) {
      const k = chiaveNome(o.student_name);
      if (!perChiave.get(k)) perChiave.set(k, o.student_class ?? null);
    }
    const classi = u.nomi.map((n) => perChiave.get(chiaveNome(n)) ?? null);
    const date = collegate.map((x, k) => dataSedutaDocumento(x, prima.planned_dates?.[k], (presenze[k] ?? []).map((o) => o.created_at)));
    return { cc, u, classi, date, roster };
  };
  const elencoDi = (roster: Alunno[], classe: string, tutta: boolean) => (tutta ? riservaClasse(roster, classe) : []);
  /** Apre subito Registro o Verbali, oppure mostra prima i nominativi da sistemare. */
  const datiVerbali = (kind: CorsoKind, p: Attesa["p"]) =>
    ({ ...statoInizialeVerbali({ kind, classe: p.cc.class_name, codiceCorso: p.cc.course_code, data: p.date[questa] ?? sessionDateLabel(s.created_at), iscritti: 0, presenti: 0 }), prefisso: prefissoAnno(s.school_year, s.created_at) });
  const conControllo = async (a: Attesa) => {
    const { roster, cc } = a.p;
    setAnagrafica(roster);
    setClasseCorso(cc.class_name);
    const righe = registro.calcola(elencoDi(roster, cc.class_name, a.tutta), roster, cc.class_name).righe;
    if (controlla(righe, roster, cc.class_name).length) setAttesa(a);
    else await procedi(a, roster);
  };
  const procedi = async (a: Attesa, roster: Alunno[]) => {
    if (a.tipo !== "verbali") await mostraRegistro(a.kind, a.p, roster, a.tutta, a.tipo === "fascicolo");
    else mostraVerbali(a.kind, a.p, roster, a.tutta);
  };
  const apri = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    if (!registro.pronto || versioni.isPending) { toast.error("Registro non ancora caricato: controlla di aver eseguito registro_presenze.sql e riprova."); return; }
    setKindScelto(kind);
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    await conControllo({ tipo: "registro", kind, tutta: tuttaLaClasse, anno, p });
  };
  avviaAttestatiRef.current = kindFisso
    ? () => {
        setApriAttestatiSubito(true);
        void apri(kindFisso, s.class_name ?? "", s.course_code ?? "", s.school_year ?? annoPredefinito(), false);
      }
    : null;
  const mostraRegistro = async (kind: CorsoKind, p: Attesa["p"], roster: Alunno[], tuttaLaClasse: boolean, conVerbali: boolean) => {
    setAnagrafica(roster);
    setRiserva(elencoDi(roster, p.cc.class_name, tuttaLaClasse));
    const extraRows: { id: string; text: string }[] = [];
    for (let offset = 0; ; ) {
      const { data, error } = await supabase.from("course_extra_topics").select("id, text")
        .eq("course_kind", kind).order("sort_order").order("created_at").order("id").range(offset, offset + 999);
      if (error) { toast.error("Argomenti aggiuntivi non disponibili: riprova prima di aprire il registro."); return; }
      if (!data.length) break;
      extraRows.push(...data);
      offset += data.length;
    }
    const params: ParamsStato = {
      argomentiExtra: extraRows,
      kind,
      classe: p.cc.class_name,
      codice: codiceRegistro(prima.code, p.cc.course_code),
      data: periodoCorso(p.date, prima.planned_dates),
      nomi: p.u.nomi,
      classi: p.classi,
      asterischi: p.u.asterischi,
      nSedute: CORSI[kind].sedute,
      assenti: p.u.assenti.map(righeAssenti),
      // Solo gli orari ufficiali della sessione, mai gli arrivi degli alunni.
      orariSedute: prima.planned_times ?? [],
    };
    const nuovo = statoIniziale({ ...params, dateSedute: p.date });
    const { data: memorizzati } = await supabase.from("course_topic_texts").select("base_text, text").eq("course_kind", kind);
    const perTutti = Object.fromEntries((memorizzati ?? []).map((r) => [r.base_text, r.text]));
    const grezzi = registro.s.blocchi as typeof nuovo.blocchi | undefined;
    const salvati = grezzi && adeguaBlocchi(kind, grezzi, registro.s.elencoArgomenti);
    // Quello salvato prevale; data e ore ancora vuote prendono i valori della seduta.
    const blocchi = salvati?.length === nuovo.blocchi.length
      ? salvati.map((b, i) => {
          const n = nuovo.blocchi[i]!;
          // Se la ripartizione tra le sedute è cambiata, data e orario salvati non valgono più.
          const spostata = b.seduta !== undefined && b.seduta !== n.seduta;
          return { ...b, seduta: n.seduta!, data: dataIt(collegate[n.seduta!]?.held_date) || (!spostata && b.data) || n.data, dalle: (!spostata && b.dalle) || n.dalle, alle: (!spostata && b.alle) || n.alle };
        })
      : nuovo.blocchi;
    setIniziale({ ...nuovo, ...campiRegistro(scuolaDelCorso()), blocchi, argomenti: sincronizzaArgomenti(applicaTesti(kind, nuovo.argomenti, perTutti, registro.s.testiArgomenti), blocchi) });
    setVerbaliAllegati(conVerbali ? { ...datiVerbali(kind, p), ...campiVerbali(scuolaDelCorso()) } : null);
    setVista("registro");
  };
  // i documenti usano i dati scuola in vigore alla prima seduta
  const scuolaDelCorso = () => valida(versioni.data ?? [], prima.held_date ?? prima.planned_dates?.[0] ?? prima.created_at.slice(0, 10));
  const apriVerbali = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    if (verbaliDallaSedutaSbagliata && !window.confirm(`${avvisoVerbali}\n\nVuoi aprirli lo stesso da questa seduta?`)) return;
    setKindScelto(kind);
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    if (!registro.pronto || versioni.isPending) { toast.error("Registro non ancora caricato: riprova."); return; }
    await conControllo({ tipo: "verbali", kind, tutta: tuttaLaClasse, anno, p });
  };
  const mostraVerbali = (kind: CorsoKind, p: Attesa["p"], roster: Alunno[], tuttaLaClasse: boolean) => {
    const calc = registro.calcola(elencoDi(roster, p.cc.class_name, tuttaLaClasse), roster, p.cc.class_name, { sedute: CORSI[kind].sedute, ore: CORSI[kind].ore, perGiorno: oreSedute(kind, prima.planned_times ?? []) });
    if (calc.omonimiAperti.length) { toast.error(`Verbali bloccati: apri il Registro e risolvi gli omonimi (${calc.omonimiAperti.map((o) => o.nome).join(", ")}).`); return; }
    const sospesi = calc.esiti.filter((e) => e.esito === "da_decidere").length;
    if (sospesi) { toast.error(`Verbali bloccati: nel Registro ci sono ${sospesi} alunni da decidere.`); return; }
    setInizialeVerbali({ ...datiVerbali(kind, p), ...campiVerbali(scuolaDelCorso()), ...conteggiVerbali(calc.esiti) });
    setVista("verbali");
  };

  const apriFascicolo = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    if (verbaliDallaSedutaSbagliata && !window.confirm(`${avvisoVerbali}\n\nVuoi aprirli lo stesso da questa seduta?`)) return;
    if (!registro.pronto || versioni.isPending) { toast.error("Registro non ancora caricato: riprova."); return; }
    setKindScelto(kind);
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (p) await conControllo({ tipo: "fascicolo", kind, tutta: tuttaLaClasse, anno, p });
  };

  /** Nome scelto in anagrafica: si corregge nelle presenze di tutte le sedute e nelle righe già confermate. */
  const rinomina = async (vecchio: string, nuovo: string) => {
    const k = chiaveNome(vecchio);
    const ids = presenze.flat().filter((o) => chiaveNome(o.student_name) === k).map((o) => o.id);
    if (ids.length) {
      const { error } = await supabase.from("attendance_seats").update({ student_name: nuovo }).in("id", ids);
      if (error) { toast.error("Nome non corretto nelle presenze: riprova."); return; }
    }
    const righe = registro.s.righe;
    if (righe?.some((r) => chiaveNome(r.nome) === k))
      await registro.salva({ righe: righe.map((r) => (chiaveNome(r.nome) === k ? { ...r, nome: nuovo } : r)) });
    await qc.invalidateQueries();
    toast.success("Nome corretto nel registro.");
  };

  const aule: DatiAula[] = collegate.map((x, k) => ({
    code: x.code,
    title: x.title,
    classeCorso: collegate.length > 1 ? `${classCourseLabel(x)} · Seduta ${k + 1}` : classCourseLabel(x),
    createdAt: x.created_at,
    dataCorso: dataSedutaDocumento(x, prima.planned_dates?.[k], (presenze[k] ?? []).map((o) => o.created_at)),
    hidden: nascosti[k] ?? [],
    people: presenze[k] ?? [],
  }));

  if (vista === "registro" && iniziale)
    return <RegistroEditor sedute={collegate.map((x) => x.id)} iniziale={iniziale} registro={registro} riserva={riserva} anagrafica={anagrafica} classeCorso={classeCorso} verbali={verbaliAllegati} aule={aule} gradimentoId={multi ? collegate[seduteDelCorso(s.course_kind) - 1]?.id : prima.id} apriAttestati={apriAttestatiSubito} onIndietro={() => { setApriAttestatiSubito(false); setVista("scelta"); }} />;
  if (vista === "verbali" && inizialeVerbali)
    return <VerbaliEditor iniziale={inizialeVerbali} sessionId={prima.id} onIndietro={() => setVista("scelta")} />;
  if (vista === "aula")
    return <RegistroAula s={s} hidden={hidden} people={people} righe={registro.calcola(riserva, anagrafica, classeCorso || (s.class_name ?? "")).righe} onIndietro={() => setVista("scelta")} />;

  return (
    <main className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
        <Button variant="secondary" asChild>
          <Link to="/regia/$code" params={{ code: s.code }} onClick={backToRegia}><ArrowLeft className="h-4 w-4" /> Torna alla Regia</Link>
        </Button>
        <Logo />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          {s.planned_rooms?.[(s.sitting ?? 1) - 1]?.trim() && <p className="text-sm text-muted-foreground">Aula: {s.planned_rooms[(s.sitting ?? 1) - 1]}</p>}
          <p className="truncate text-sm text-muted-foreground">Registro{classCourseLabel(s) ? ` · ${classCourseLabel(s)}` : ""}{s.title ? ` · ${s.title}` : ""}</p>
        </div>
        <DatePreviste s={s} />
        <p className="ml-auto text-sm font-semibold">
          {collegate.length > 1 ? `Registrati: ${presenze.map((p, k) => `seduta ${k + 1} → ${p.length}`).join(", ")}` : `Alunni registrati: ${people.length}`}
        </p>
      </header>
      <div className="mx-auto mt-4 max-w-3xl px-4">
        <DataCorsoStato s={s} />
      </div>
      {nSeduteCorso > 1 && (
        <p role="note" className={`mx-auto mt-4 max-w-3xl rounded-xl border-2 p-4 font-semibold ${verbaliDallaSedutaSbagliata ? "border-warning text-warning" : "border-border"}`}>
          {verbaliDallaSedutaSbagliata ? `Promemoria: ${avvisoVerbali}` : "Sei nell’ultima seduta: è quella giusta per i Verbali."}
        </p>
      )}
      <SceltaCorso kindFisso={kindFisso} classeIniziale={s.class_name ?? ""} codiceIniziale={s.course_code ?? ""} annoIniziale={s.school_year ?? annoPredefinito()} onAvanti={apri} onVerbali={apriVerbali} onFascicolo={apriFascicolo} onAula={() => setVista("aula")} />
      {attesa && (
        <ControlloAnagrafica
          problemi={controlla(registro.calcola(elencoDi(anagrafica, attesa.p.cc.class_name, attesa.tutta), anagrafica, attesa.p.cc.class_name).righe, anagrafica, attesa.p.cc.class_name)}
          anno={attesa.anno}
          classeCorso={attesa.p.cc.class_name}
          classi={[...new Set(anagrafica.map((a) => a.class_name))]}
          onSalvato={() => void leggiTutti(attesa.anno).then(setAnagrafica).catch(() => toast.error("Anagrafica non ricaricata: chiudi e riapri."))}
          onRinomina={(v, n) => void rinomina(v, n)}
          onContinua={() => { setAttesa(null); void procedi(attesa, anagrafica); }}
          onAnnulla={() => setAttesa(null)}
        />
      )}
    </main>
  );
}
