/**
 * File:        RegistroPage.tsx
 * Percorso:    src/features/registro/RegistroPage.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Pagina Registro (solo formatore): scelta corso Base/Specifico, anteprima modificabile delle pagine A4 e PDF; fascicolo Verbali; accesso alla mappa aula.
 */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { classCourseLabel, cleanClassCourse } from "@/lib/safeboard";
import { abbinaPresenti, alunniDellaClasse, annoPredefinito, chiaveNome } from "@/features/alunni/anagrafica";
import { stessaClasse } from "@/features/presenze/aula";
import { useAuth } from "@/hooks/use-auth";
import { useSessionByCode } from "@/hooks/use-session-data";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { useOccupants, useRoom } from "@/features/presenze/use-presenze";
import { RegistroAula } from "./RegistroAula";
import { RegistroEditor } from "./RegistroEditor";
import { VerbaliEditor } from "./VerbaliEditor";
import { SceltaCorso } from "./SceltaCorso";
import { statoIniziale, type CorsoKind, type DatiRegistro } from "./corsi";
import { codiceRegistro, sessionDateLabel, sortOccupantsByName } from "./registro";
import { statoInizialeVerbali, type DatiVerbali } from "./verbali";

type Vista = "scelta" | "registro" | "verbali" | "aula";

export function RegistroPage({ code }: { code: string }) {
  const { user, loading } = useAuth();
  const session = useSessionByCode(code);
  const s = session.data;
  const qc = useQueryClient();
  const owner = !!user && s?.owner_id === user.id;
  const room = useRoom(owner ? s?.id : undefined);
  const occupants = useOccupants(owner ? s?.id : undefined);
  const [vista, setVista] = useState<Vista>("scelta");
  const [iniziale, setIniziale] = useState<DatiRegistro | null>(null);
  const [inizialeVerbali, setInizialeVerbali] = useState<DatiVerbali | null>(null);

  if (loading || session.isLoading) return <div className="min-h-screen bg-background" />;
  if (!user || !s || s.owner_id !== user.id)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-center">
        <div><p className="text-lg">Sessione non disponibile o accesso richiesto.</p><Link to="/" className="mt-4 inline-block text-primary underline">Vai alla regia</Link></div>
      </main>
    );
  if (room.isPending || occupants.isPending) return <div className="min-h-screen bg-background" />;

  const hidden = room.data?.hidden_seats ?? [];
  const people = occupants.data ?? [];
  const ordinati = sortOccupantsByName(people);

  const backToRegia = (e: React.MouseEvent) => {
    // Aperto dalla Regia in una scheda propria: chiudendola si torna alla Regia, ancora in funzione.
    if (window.opener && !window.opener.closed) { e.preventDefault(); window.close(); }
  };
  /** Salva classe, codice e anno sulla sessione e prepara i nomi (anagrafica Excel + presenti) e il numero di iscritti. */
  const prepara = async (classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const cc = cleanClassCourse(classeIn, codiceIn);
    if (!cc) return null;
    // Classe e codice corso vivono sulla sessione: se li cambi qui, cambiano in tutta la sessione.
    if (cc.class_name !== s.class_name || cc.course_code !== s.course_code || anno !== s.school_year) {
      const { data, error } = await supabase.from("sessions").update({ ...cc, school_year: anno }).eq("id", s.id).select("id");
      if (error || data.length === 0) { toast.error("Non è stato possibile salvare classe e codice corso: riprova."); return null; }
      void qc.invalidateQueries({ queryKey: ["session", code] });
    }
    // Anagrafica caricata da Excel (solo tua): i presenti trovati prendono il nome ufficiale COGNOME NOME.
    let nomi = ordinati.map((o) => o.student_name);
    let iscritti = nomi.length;
    const roster = await supabase.from("students").select("class_name, last_name, first_name").eq("school_year", anno).limit(1000);
    if (roster.error) {
      toast.error("Anagrafica alunni non disponibile: uso i nomi scritti dagli alunni.");
    } else {
      const classe = alunniDellaClasse(roster.data, cc.class_name);
      if (classe.length === 0) {
        toast.info(`Nessun alunno in anagrafica per ${cc.class_name} ${anno}: uso i nomi scritti dagli alunni.`);
      } else {
        const m = abbinaPresenti(nomi, classe, tuttaLaClasse);
        nomi = m.nomi;
        iscritti = classe.length + m.nonAbbinati.length;
        if (m.nonAbbinati.length) toast.info(`${m.nonAbbinati.length} presenti non trovati in anagrafica (nome lasciato com'è scritto): ${m.nonAbbinati.join(", ")}`, { duration: 10000 });
      }
    }
    // Classe di ogni alunno (quella scritta in Presenze); chi non ne ha una prende la classe del corso.
    const perChiave = new Map(people.map((o) => [chiaveNome(o.student_name), o.student_class ?? null]));
    const classi = nomi.map((n) => perChiave.get(chiaveNome(n)) ?? null);
    return { cc, nomi, classi, iscritti };
  };
  const apri = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    setIniziale(statoIniziale({ kind, classe: p.cc.class_name, codice: codiceRegistro(s.code, p.cc.course_code), data: sessionDateLabel(s.created_at), nomi: p.nomi, classi: p.classi }));
    setVista("registro");
  };
  const apriVerbali = async (kind: CorsoKind, classeIn: string, codiceIn: string, anno: string, tuttaLaClasse: boolean) => {
    const p = await prepara(classeIn, codiceIn, anno, tuttaLaClasse);
    if (!p) return;
    setInizialeVerbali(statoInizialeVerbali({ kind, classe: p.cc.class_name, codiceCorso: p.cc.course_code, data: sessionDateLabel(s.created_at), iscritti: p.iscritti, presenti: people.filter((o) => !o.student_class || stessaClasse(o.student_class, p.cc.class_name)).length }));
    setVista("verbali");
  };

  if (vista === "registro" && iniziale)
    return <RegistroEditor iniziale={iniziale} alunniTotali={people.length} aula={{ code: s.code, title: s.title, classeCorso: classCourseLabel(s), createdAt: s.created_at, hidden, people }} onIndietro={() => setVista("scelta")} />;
  if (vista === "verbali" && inizialeVerbali)
    return <VerbaliEditor iniziale={inizialeVerbali} onIndietro={() => setVista("scelta")} />;
  if (vista === "aula")
    return <RegistroAula s={s} hidden={hidden} people={people} onIndietro={() => setVista("scelta")} />;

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
        <p className="ml-auto text-sm font-semibold">Alunni registrati: {people.length}</p>
      </header>
      <SceltaCorso classeIniziale={s.class_name ?? ""} codiceIniziale={s.course_code ?? ""} annoIniziale={s.school_year ?? annoPredefinito()} onAvanti={apri} onVerbali={apriVerbali} onAula={() => setVista("aula")} />
    </main>
  );
}
