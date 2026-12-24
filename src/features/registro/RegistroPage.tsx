/* ==========================================================================
 * Titolo:         RegistroPage.tsx
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/RegistroPage.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { dataSedutaDocumento, periodoCorso } from "@/features/date-previste/effettive/dataCorso";
import { leggiTutti } from "@/features/alunni/lettura/leggiTutti";
import { useState } from "react";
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Logo } from "@/components/Logo";
import { soloPresenti } from "@/features/presenze/stato/azioni";
import { useOccupants, useRoom } from "@/features/presenze/use-presenze";
import { RegistroAula } from "./RegistroAula";
import { RegistroEditor, type DatiAula } from "./RegistroEditor";
import { VerbaliEditor } from "./VerbaliEditor";
import { SceltaCorso } from "./SceltaCorso";
import { CORSI, statoIniziale, type CorsoKind, type DatiRegistro } from "./corsi";
import { codiceRegistro, sessionDateLabel, sortOccupantsByName } from "./registro";
import { righeAssenti, unisciPresenze } from "./sedute";
import { ORDINALI, seduteDelCorso, useSeduteCollegate } from "./use-sedute";
import { statoInizialeVerbali, type DatiVerbali } from "./verbali";

type Vista = "scelta" | "registro" | "verbali" | "aula";
type ParamsStato = Parameters<typeof statoIniziale>[0];
/** Registro pronto, in attesa che il formatore confermi la compilazione automatica delle date. */
type Bozza = { params: ParamsStato; date: string[]; totale: number };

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
  const [vista, setVista] = useState<Vista>("scelta");
  const [iniziale, setIniziale] = useState<DatiRegistro | null>(null);
  const [totale, setTotale] = useState(0);
  const [bozza, setBozza] = useState<Bozza | null>(null);
  const [inizialeVerbali, setInizialeVerbali] = useState<DatiVerbali | null>(null);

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
    let classeAnagrafica: { class_name: string; last_name: string; first_name: string }[] = [];
    const roster = await leggiTutti(anno).then((data) => ({ data, error: null })).catch((error: unknown) => ({ data: [], error }));
    if (roster.error) {
      toast.error("Anagrafica alunni non disponibile: uso i nomi scritti dagli alunni.");
    } else {
      classeAnagrafica = alunniDellaClasse(roster.data, cc.class_name);
      if (classeAnagrafica.length === 0) toast.info(`Nessun alunno in anagrafica per ${cc.class_name} ${anno}: uso i nomi scritti dagli alunni.`);
    }
    const u = unisciPresenze(nomiSedute, classeAnagrafica, tuttaLaClasse);
    if (u.nonAbbinati.length && classeAnagrafica.length) toast.info(`${u.nonAbbinati.length} presenti non trovati in anagrafica (nome lasciato com'è scritto): ${u.nonAbbinati.join(", ")}`, { duration: 10000 });
    if (collegate.length < seduteDelCorso(s.course_kind)) toast.info("Non tutte le sedute sono state create: nel registro ci sono solo le presenze di quelle esistenti.");
    const iscritti = classeAnagrafica.length ? classeAnagrafica.length + u.nonAbbinati.length : u.nomi.length;
    // Classe di ogni alunno (quella scritta in Presenze); chi non ne ha una prende la classe del corso.
    const perChiave = new Map<string, string | null>();
    for (const o of presenze.flat()) {
      const k = chiaveNome(o.student_name);
      if (!perChiave.get(k)) perChiave.set(k, o.student_class ?? null);
    }
    const classi = u.nomi.map((n) => perChiave.get(chiaveNome(n)) ?? null);
    const date = collegate.map((x, k) => dataSedutaDocumento(x, prima.planned_dates?.[k], (presenze[k] ?? []).map((o) => o.created_at)));
    return { cc, u, classi, iscritti, date };
  };
  const apri = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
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
    // Le date delle lezioni si compilano da sole solo dopo la conferma del formatore.
    setBozza({ params, date: p.date, totale: p.u.nomi.length });
  };
  const finalizza = (conDate: boolean) => {
    if (!bozza) return;
    setIniziale(statoIniziale({ ...bozza.params, ...(conDate ? { dateSedute: bozza.date } : {}) }));
    setTotale(bozza.totale);
    setBozza(null);
    setVista("registro");
  };
  const apriVerbali = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    if (verbaliDallaSedutaSbagliata && !window.confirm(`${avvisoVerbali}\n\nVuoi aprirli lo stesso da questa seduta?`)) return;
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    setInizialeVerbali(statoInizialeVerbali({ kind, classe: p.cc.class_name, codiceCorso: p.cc.course_code, data: p.date[questa] ?? sessionDateLabel(s.created_at), iscritti: p.iscritti, presenti: people.filter((o) => !o.student_class || stessaClasse(o.student_class, p.cc.class_name)).length }));
    setVista("verbali");
  };

  const aule: DatiAula[] = collegate.map((x, k) => ({
    code: x.code,
    title: x.title,
    classeCorso: collegate.length > 1 ? `${classCourseLabel(x)} · Seduta ${k + 1}` : classCourseLabel(x),
    createdAt: x.created_at,
    hidden: nascosti[k] ?? [],
    people: presenze[k] ?? [],
  }));

  if (vista === "registro" && iniziale)
    return <RegistroEditor iniziale={iniziale} alunniTotali={totale} aule={aule} gradimentoId={multi ? collegate[seduteDelCorso(s.course_kind) - 1]?.id : prima.id} onIndietro={() => setVista("scelta")} />;
  if (vista === "verbali" && inizialeVerbali)
    return <VerbaliEditor iniziale={inizialeVerbali} onIndietro={() => setVista("scelta")} />;
  if (vista === "aula")
    return <RegistroAula s={s} hidden={hidden} people={people} onIndietro={() => setVista("scelta")} />;

  const date = bozza?.date ?? [];
  return (
    <main className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center gap-4 border-b px-6 py-4">
        <Button variant="secondary" asChild>
          <Link to="/regia/$code" params={{ code: s.code }} onClick={backToRegia}><ArrowLeft className="h-4 w-4" /> Torna alla Regia</Link>
        </Button>
        <Logo />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tracking-[0.2em]">{s.code}</p>
          <p className="truncate text-sm text-muted-foreground">Registro{classCourseLabel(s) ? ` · ${classCourseLabel(s)}` : ""}{s.title ? ` · ${s.title}` : ""}</p>
        </div>
        <p className="ml-auto text-sm font-semibold">
          {collegate.length > 1 ? `Registrati: ${presenze.map((p, k) => `seduta ${k + 1} → ${p.length}`).join(", ")}` : `Alunni registrati: ${people.length}`}
        </p>
      </header>
      {nSeduteCorso > 1 && (
        <p role="note" className={`mx-auto mt-4 max-w-3xl rounded-xl border-2 p-4 font-semibold ${verbaliDallaSedutaSbagliata ? "border-warning text-warning" : "border-border"}`}>
          {verbaliDallaSedutaSbagliata ? `Promemoria: ${avvisoVerbali}` : "Sei nell’ultima seduta: è quella giusta per i Verbali."}
        </p>
      )}
      <SceltaCorso kindFisso={kindFisso} classeIniziale={s.class_name ?? ""} codiceIniziale={s.course_code ?? ""} annoIniziale={s.school_year ?? annoPredefinito()} onAvanti={apri} onVerbali={apriVerbali} onAula={() => setVista("aula")} />
      <Dialog open={!!bozza} onOpenChange={(o) => { if (!o) finalizza(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Compilare le date delle lezioni?</DialogTitle>
            <DialogDescription>
              {date.length > 1
                ? `${date.map((d, k) => `Seduta ${k + 1} (ore ${k * 4 + 1}–${k * 4 + 4}): ${d}`).join(" · ")}.`
                : `Data delle lezioni (ore 1–4): ${date[0] ?? ""}.`}{" "}
              È il giorno del primo arrivo registrato in Presenze. {bozza?.params.orariSedute?.some(Boolean) ? "Gli orari ufficiali sono compilati" : "Gli orari restano vuoti"}; potrai correggere tutto nell'anteprima.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => finalizza(false)}>No, lascia vuote</Button>
            <Button onClick={() => finalizza(true)}>Sì, compila le date</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
