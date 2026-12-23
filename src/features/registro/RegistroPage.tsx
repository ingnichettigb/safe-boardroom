/**
 * File:        RegistroPage.tsx
 * Percorso:    src/features/registro/RegistroPage.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Pagina Registro (solo formatore): tipo di corso dalla sessione, Specifico su due sedute collegate, anteprima modificabile delle pagine A4 e PDF; fascicolo Verbali; accesso alla mappa aula.
 */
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
import { useOccupants, useRoom } from "@/features/presenze/use-presenze";
import { RegistroAula } from "./RegistroAula";
import { RegistroEditor, type DatiAula } from "./RegistroEditor";
import { VerbaliEditor } from "./VerbaliEditor";
import { SceltaCorso } from "./SceltaCorso";
import { CORSI, statoIniziale, type CorsoKind, type DatiRegistro } from "./corsi";
import { codiceRegistro, sessionDateLabel, sortOccupantsByName } from "./registro";
import { dataSeduta, righeAssenti, unisciSedute } from "./sedute";
import { useSeduteCollegate } from "./use-sedute";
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
  const specifico = s?.course_kind === "specifico";
  const sedute = useSeduteCollegate(s);
  // Base: una sola sessione. Specifico: prima e seconda seduta, ognuna con la sua mappa aula e le sue presenze.
  const prima: Session | undefined = !s ? undefined : specifico ? (sedute.data?.prima ?? (s.sitting === 2 ? undefined : s)) : s;
  const seconda: Session | undefined = specifico ? (sedute.data?.seconda ?? (s?.sitting === 2 ? s : undefined)) : undefined;
  const id1 = owner ? prima?.id : undefined;
  const id2 = owner ? seconda?.id : undefined;
  const room1 = useRoom(id1);
  const occ1 = useOccupants(id1);
  const room2 = useRoom(id2);
  const occ2 = useOccupants(id2);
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
  if ((specifico && sedute.isPending) || !prima || inAttesa(id1, room1, occ1) || inAttesa(id2, room2, occ2)) return <div className="min-h-screen bg-background" />;

  const people1 = occ1.data ?? [];
  const people2 = occ2.data ?? [];
  const hidden1 = room1.data?.hidden_seats ?? [];
  const hidden2 = room2.data?.hidden_seats ?? [];
  // La seduta che stai guardando (per Verbali e Mappa aula): la sua mappa e i suoi presenti.
  const questa2 = !!seconda && s.id === seconda.id;
  const hidden = questa2 ? hidden2 : hidden1;
  const people = questa2 ? people2 : people1;
  const kindFisso: CorsoKind | null = s.course_kind && s.course_kind in CORSI ? (s.course_kind as CorsoKind) : null;

  const backToRegia = (e: React.MouseEvent) => {
    // Aperto dalla Regia in una scheda propria: chiudendola si torna alla Regia, ancora in funzione.
    if (window.opener && !window.opener.closed) { e.preventDefault(); window.close(); }
  };
  /** Salva classe, codice e anno sulle sessioni del corso e prepara i nomi (anagrafica Excel + presenti delle sedute) e il numero di iscritti. */
  const prepara = async (classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const cc = cleanClassCourse(classeIn, codiceIn);
    if (!cc) return null;
    // Classe e codice corso vivono sulla sessione: se li cambi qui, cambiano in tutte le sedute del corso.
    const ids = [prima.id, ...(seconda ? [seconda.id] : [])];
    const daSalvare = [prima, ...(seconda ? [seconda] : [])].some((x) => cc.class_name !== x.class_name || cc.course_code !== x.course_code || anno !== x.school_year);
    if (daSalvare) {
      const { data, error } = await supabase.from("sessions").update({ ...cc, school_year: anno }).in("id", ids).select("id");
      if (error || data.length !== ids.length) { toast.error("Non è stato possibile salvare classe e codice corso: riprova."); return null; }
      void qc.invalidateQueries({ queryKey: ["session", code] });
      void qc.invalidateQueries({ queryKey: ["sedute-collegate"] });
    }
    // Anagrafica caricata da Excel (solo tua): i presenti trovati prendono il nome ufficiale COGNOME NOME.
    const nomi1 = sortOccupantsByName(people1).map((o) => o.student_name);
    const nomi2 = seconda ? sortOccupantsByName(people2).map((o) => o.student_name) : null;
    let classeAnagrafica: { class_name: string; last_name: string; first_name: string }[] = [];
    const roster = await supabase.from("students").select("class_name, last_name, first_name").eq("school_year", anno).limit(1000);
    if (roster.error) {
      toast.error("Anagrafica alunni non disponibile: uso i nomi scritti dagli alunni.");
    } else {
      classeAnagrafica = alunniDellaClasse(roster.data, cc.class_name);
      if (classeAnagrafica.length === 0) toast.info(`Nessun alunno in anagrafica per ${cc.class_name} ${anno}: uso i nomi scritti dagli alunni.`);
    }
    const u = unisciSedute(nomi1, nomi2, classeAnagrafica, tuttaLaClasse);
    if (u.nonAbbinati.length && classeAnagrafica.length) toast.info(`${u.nonAbbinati.length} presenti non trovati in anagrafica (nome lasciato com'è scritto): ${u.nonAbbinati.join(", ")}`, { duration: 10000 });
    if (specifico && !seconda) toast.info("La seconda seduta non è ancora stata creata: nel registro ci sono solo le presenze della prima.");
    const iscritti = classeAnagrafica.length ? classeAnagrafica.length + u.nonAbbinati.length : u.nomi.length;
    // Classe di ogni alunno (quella scritta in Presenze); chi non ne ha una prende la classe del corso.
    const perChiave = new Map<string, string | null>();
    for (const o of [...people1, ...people2]) {
      const k = chiaveNome(o.student_name);
      if (!perChiave.get(k)) perChiave.set(k, o.student_class ?? null);
    }
    const classi = u.nomi.map((n) => perChiave.get(chiaveNome(n)) ?? null);
    const date = [dataSeduta(people1.map((o) => o.created_at), prima.created_at), ...(seconda ? [dataSeduta(people2.map((o) => o.created_at), seconda.created_at)] : [])];
    return { cc, u, classi, iscritti, date };
  };
  const apri = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    const params: ParamsStato = {
      kind,
      classe: p.cc.class_name,
      codice: codiceRegistro(prima.code, p.cc.course_code),
      data: sessionDateLabel(prima.created_at),
      nomi: p.u.nomi,
      classi: p.classi,
      asterischi: p.u.asterischi,
      nSedute: kind === "specifico" ? 2 : 1,
      assenti: [righeAssenti(p.u.assenti[0]), righeAssenti(p.u.assenti[1])],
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
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    setInizialeVerbali(statoInizialeVerbali({ kind, classe: p.cc.class_name, codiceCorso: p.cc.course_code, data: sessionDateLabel(s.created_at), iscritti: p.iscritti, presenti: people.filter((o) => !o.student_class || stessaClasse(o.student_class, p.cc.class_name)).length }));
    setVista("verbali");
  };

  const aule: DatiAula[] = [prima, ...(seconda ? [seconda] : [])].map((x, k) => ({
    code: x.code,
    title: x.title,
    classeCorso: seconda ? `${classCourseLabel(x)} · Seduta ${k + 1}` : classCourseLabel(x),
    createdAt: x.created_at,
    hidden: k === 0 ? hidden1 : hidden2,
    people: k === 0 ? people1 : people2,
  }));

  if (vista === "registro" && iniziale)
    return <RegistroEditor iniziale={iniziale} alunniTotali={totale} aule={aule} gradimentoId={specifico ? seconda?.id : prima.id} onIndietro={() => setVista("scelta")} />;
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
          {seconda ? `Alunni registrati: seduta 1 → ${people1.length}, seduta 2 → ${people2.length}` : `Alunni registrati: ${people.length}`}
        </p>
      </header>
      <SceltaCorso kindFisso={kindFisso} classeIniziale={s.class_name ?? ""} codiceIniziale={s.course_code ?? ""} annoIniziale={s.school_year ?? annoPredefinito()} onAvanti={apri} onVerbali={apriVerbali} onAula={() => setVista("aula")} />
      <Dialog open={!!bozza} onOpenChange={(o) => { if (!o) finalizza(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Compilare le date delle lezioni?</DialogTitle>
            <DialogDescription>
              {date.length > 1
                ? `Seduta 1 (ore 1–4): ${date[0]} · Seduta 2 (ore 5–8): ${date[1]}.`
                : `Data delle lezioni (ore 1–4): ${date[0] ?? ""}.`}{" "}
              È il giorno del primo arrivo registrato in Presenze. Gli orari restano vuoti; potrai correggere tutto nell'anteprima.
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
