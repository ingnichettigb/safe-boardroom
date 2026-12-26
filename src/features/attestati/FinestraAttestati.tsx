/* ==========================================================================
 * Titolo:         FinestraAttestati.tsx
 * Revisione:      02
 * Data revisione: 26/12/2026
 * Percorso:       src/features/attestati/FinestraAttestati.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Riepilogo degli iscritti e stampa/PDF degli attestati (singolo, un file per alunno, o PDF unico).
 * ========================================================================== */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DatiRegistro } from "@/features/registro/corsi";
import type { EsitoRiga, RigaReg } from "@/features/registro/ordine";
import intestazione from "@/features/registro/assets/intestazione-aselli.png";
import {
  annoCorso,
  argomentiSvolti,
  codiceProgressivo,
  modalita,
  monteOre,
  nomeFileSingolo,
  nomeFileTutti,
  oreCorso,
  perFinestra,
  periodo,
  voci,
  type SchedaAttestato,
  type Voce,
} from "./dati";
import { ATTESTATO_CSS, PaginaAttestato, type CorsoAttestato } from "./PaginaAttestato";
import { useAttestati } from "./use-attestati";

/** Pagina A4 orizzontale, solo mentre si stampano gli attestati: tutto il resto è nascosto. */
const STAMPA_CSS = `
.attestati-stampa{display:none}
@media print{
  @page{size:A4 landscape;margin:0}
  html,body{margin:0!important;padding:0!important;background:#fff!important}
  body>*:not(.attestati-stampa){display:none!important}
  .attestati-stampa{display:block!important}
}`;

export type ProprietaFinestra = {
  aperta: boolean;
  onChiudi: () => void;
  dati: DatiRegistro;
  calc: {
    righe: readonly RigaReg[];
    esiti: readonly EsitoRiga[];
    svolti: readonly boolean[];
    omonimiAperti: readonly { posti: readonly number[] }[];
  };
  anagrafica: readonly SchedaAttestato[];
  classeCorso: string;
  sedute: readonly string[];
};

export function FinestraAttestati({
  aperta,
  onChiudi,
  dati,
  calc,
  anagrafica,
  classeCorso,
  sedute,
}: ProprietaFinestra) {
  const test = useAttestati(sedute, aperta);
  const [esclusi, setEsclusi] = useState<ReadonlySet<string>>(new Set());
  const [stampa, setStampa] = useState<{ voci: Voce[]; file: string } | null>(null);
  // Il browser salva un PDF per finestra di stampa: con "un file per alunno" si avanza un clic alla volta.
  const [coda, setCoda] = useState<{ lista: Voce[]; fatti: number } | null>(null);

  const tutte = voci({
    righe: calc.righe,
    esiti: calc.esiti,
    omonimi: calc.omonimiAperti,
    anagrafica,
    classeCorso: classeCorso || dati.classe,
    consegne: test.data?.consegne ?? [],
  });
  const idonei = tutte.filter((v) => v.idoneo);
  const scelti = idonei.filter((v) => !esclusi.has(v.key));

  const { ore } = oreCorso(dati.codice, dati.kind);
  const quando = periodo(dati.blocchi, dati.periodo);
  const argomenti = argomentiSvolti(dati.argomenti, dati.blocchi);
  const corso: CorsoAttestato = {
    kind: dati.kind,
    codice: dati.codice,
    titoloCorso: dati.titoloCorso,
    ore: monteOre(ore),
    periodo: quando.testo,
    dataFirma: quando.ultima,
    modalita: modalita(dati.blocchi),
    ateco: dati.ateco.replace(/\s*\/\s*alternanza$/i, ""),
    organizzatore: dati.organizzatore,
    sede: dati.sede.replace(/^Sede del corso\s*/i, ""),
    docente: dati.docente,
    datore: dati.datore,
    luogo: dati.luogo,
    intestazione: dati.intestazione || intestazione,
    argomenti,
  };
  const file = {
    kind: dati.kind,
    anno: annoCorso(dati.codice, quando.ultima),
    classe: dati.classe,
    codice: dati.codice,
  };

  const oreSvolte = calc.svolti.reduce(
    (a, s, g) => a + (s ? (calc.esiti[0]?.ore[g]?.length ?? 0) : 0),
    0,
  );
  const avvisi = [
    ...(argomenti.length
      ? []
      : ["Nessun argomento spuntato nel Registro: la seconda pagina resterà vuota."]),
    ...(oreSvolte === ore
      ? []
      : [`Nel Registro risultano svolte ${oreSvolte} ore, il corso ne prevede ${ore}.`]),
    ...(codiceProgressivo(dati.codice)
      ? []
      : [`Codice corso non progressivo (${dati.codice}): controlla il numero di registrazione.`]),
  ];

  const conferma = () =>
    !avvisi.length || window.confirm(`${avvisi.join("\n")}\n\nVuoi procedere con la stampa?`);
  const avvia = (lista: Voce[], nome: string) => {
    if (conferma()) setStampa({ voci: lista, file: nome });
  };
  // Nel nome del file va la classe dell'alunno (es. "3C LI"), non il testo lungo del corso.
  const nomeSingolo = (v: Voce) => nomeFileSingolo({ ...file, classe: v.classe }, v);
  const classi = [...new Set(scelti.map((v) => v.classe))];
  const nomeUnico = nomeFileTutti(classi.length === 1 ? { ...file, classe: classi[0]! } : file);
  const stampaProssimo = (lista: Voce[], fatti: number) => {
    const v = lista[fatti]!;
    setStampa({ voci: [v], file: nomeSingolo(v) });
    setCoda(fatti + 1 < lista.length ? { lista, fatti: fatti + 1 } : null);
  };
  const prossimo = coda?.lista[coda.fatti];

  // Stampa dopo che le pagine sono montate e le immagini pronte; il titolo diventa il nome del PDF.
  useEffect(() => {
    if (!stampa) return;
    let annullata = false;
    const prima = document.title;
    const fine = () => {
      document.title = prima;
      setStampa(null);
    };
    const immagini = [...document.querySelectorAll<HTMLImageElement>(".attestati-stampa img")];
    void Promise.all(immagini.map((i) => i.decode?.().catch(() => undefined))).then(() => {
      if (annullata) return;
      window.addEventListener("afterprint", fine, { once: true });
      document.title = stampa.file;
      window.print();
    });
    return () => {
      annullata = true;
      window.removeEventListener("afterprint", fine);
      document.title = prima;
    };
  }, [stampa]);

  const spunta = (key: string, si: boolean) =>
    setEsclusi((e) => {
      const n = new Set(e);
      if (si) n.delete(key);
      else n.add(key);
      return n;
    });
  const pronto = !!test.data;

  return (
    <>
      <Dialog
        open={aperta}
        onOpenChange={(v) => {
          if (!v) {
            setCoda(null);
            onChiudi();
          }
        }}
      >
        <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col">
          <DialogHeader>
            <DialogTitle>
              Attestati · {dati.classe} · {dati.codice}
            </DialogTitle>
            <DialogDescription>
              Nella finestra di stampa scegli “Salva come PDF”: orizzontale, margini nessuno,
              grafica di sfondo attiva.
            </DialogDescription>
          </DialogHeader>
          {test.isError && (
            <p role="alert" className="text-sm text-destructive">
              Consegne del test non leggibili: riprova.
            </p>
          )}
          {avvisi.map((a) => (
            <p key={a} role="alert" className="rounded-md bg-warning/20 px-3 py-1 text-sm">
              {a}
            </p>
          ))}
          {!!test.data?.nonCollegate.length && (
            <p role="alert" className="rounded-md bg-warning/20 px-3 py-1 text-sm">
              Test consegnati ma senza codice fiscale collegato: {test.data.nonCollegate.join(", ")}
              .
            </p>
          )}
          <div className="min-h-0 flex-1 overflow-auto pr-3">
            {!pronto ? (
              <p className="p-4 text-sm text-muted-foreground">Lettura delle consegne…</p>
            ) : (
              <ul className="divide-y">
                {perFinestra(tutte).map((v, i, lista) => (
                  <li key={v.key}>
                    {v.daDefinire && !lista[i - 1]?.daDefinire && (
                      <p className="pt-4 text-sm font-semibold">Da definire</p>
                    )}
                    <div className="flex items-center gap-3 py-2 text-sm">
                      <Checkbox
                        aria-label={`Seleziona ${v.nome}`}
                        disabled={!v.idoneo}
                        checked={v.idoneo && !esclusi.has(v.key)}
                        onCheckedChange={(c) => spunta(v.key, c === true)}
                      />
                      <span className="w-8 text-right text-muted-foreground">{v.posizione}</span>
                      <span className={v.idoneo ? "font-bold" : "font-normal"}>{v.nome}</span>
                      <span className="text-muted-foreground">{v.classe}</span>
                      <span className="ml-auto text-right text-muted-foreground">
                        {[...v.motivi, ...v.avvisi].join(" · ")}
                      </span>
                      {v.idoneo && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!!stampa}
                          onClick={() => avvia([v], nomeSingolo(v))}
                        >
                          Stampa/PDF singolo
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-sm">
              {scelti.length} / {idonei.length} idonei selezionati · {tutte.length} iscritti
            </p>
            {coda && prossimo ? (
              <>
                <Button variant="ghost" className="ml-auto" onClick={() => setCoda(null)}>
                  Interrompi
                </Button>
                <Button disabled={!!stampa} onClick={() => stampaProssimo(coda.lista, coda.fatti)}>
                  <FileDown className="h-4 w-4" /> Salva il prossimo ({coda.fatti + 1} di{" "}
                  {coda.lista.length}): {prossimo.nome}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="ml-auto"
                  disabled={!pronto || !scelti.length || !!stampa}
                  onClick={() => {
                    if (conferma()) stampaProssimo(scelti, 0);
                  }}
                >
                  Tutti, un file per alunno
                </Button>
                <Button
                  disabled={!pronto || !scelti.length || !!stampa}
                  onClick={() => avvia(scelti, nomeUnico)}
                >
                  <FileDown className="h-4 w-4" /> Tutti in un unico PDF
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {stampa &&
        createPortal(
          <div className="attestati-stampa">
            <style>{STAMPA_CSS + ATTESTATO_CSS}</style>
            {stampa.voci.map((v) => (
              <PaginaAttestato key={v.key} corso={corso} voce={v} file={stampa.file} />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
