/* ==========================================================================
 * Titolo:         FinestraAttestati.tsx
 * Revisione:      07
 * Data revisione: 31/12/2026
 * Percorso:       src/features/attestati/FinestraAttestati.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Riepilogo degli iscritti, anteprima e stampa/PDF degli
 *                 attestati (singolo, un file per alunno, o PDF unico).
 * Modifiche:      30/12/2026 - Aggiunta anteprima scorrevole fronte/retro
 *                 su tutte le righe e in fondo (con Precedente/Successivo),
 *                 attiva anche senza test consegnato, senza emettere,
 *                 salvare né contare stampe.
 *                 28/12/2026 - Conta le stampe di ogni attestato e chiede conferma prima di ristampare.
 *                 29/12/2026: riceve l'esito del recupero.
 *                 31/12/2026: firma del formatore su anteprima e stampa.
 *                 31/12/2026: PDF separati automatici in cartella o ZIP.
 * ========================================================================== */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Eye, FileDown } from "lucide-react";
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
import intestazione from "@/features/registro/assets/intestazione-aselli-larga.png";
import { FinestraFirma } from "@/features/firma/FinestraFirma";
import { useFirmaStampa } from "@/features/firma/use-firma-stampa";
import {
  annoCorso,
  argomentiSvolti,
  codiceProgressivo,
  modalita,
  monteOre,
  dataItaliana,
  nomeFileSingolo,
  nomeFileTutti,
  oreCorso,
  perFinestra,
  periodo,
  sessoDiscorde,
  voci,
  type SchedaAttestato,
  type Voce,
} from "./dati";
import { ATTESTATO_CSS, PaginaAttestato, type CorsoAttestato } from "./PaginaAttestato";
import { useAttestati } from "./use-attestati";
import { scegliCartella, salvaPdfSeparati, type Cartella } from "./salva-pdf";
import { prefissoAnno } from "@/features/alunni/anagrafica";
import {
  avvisoRistampa,
  chiaveEmessa,
  chiaveImmagine,
  conStampa,
  etichettaStampe,
  nuovaEmissione,
  primaDelTest,
  type Emessi,
  type Emissione,
} from "./emissione";

/** Pagina A4 orizzontale, solo mentre si stampano gli attestati: tutto il resto è nascosto. */
const STAMPA_CSS = `
.attestati-stampa{display:none}
@media print{
  @page{size:A4 landscape;margin:0}
  html,body{margin:0!important;padding:0!important;background:#fff!important}
  body>*:not(.attestati-stampa){display:none!important}
  .attestati-stampa{display:block!important}
}`;

/** Visualizzazione a schermo dell'anteprima: due pagine A4 orizzontali una sotto l'altra. */
const ANTEPRIMA_CSS = `
.attestati-anteprima .att-pagina{margin:0 auto 16px;box-shadow:0 2px 12px rgba(0,0,0,.18)}
.attestati-anteprima .att-pagina:last-child{margin-bottom:0}`;

export type ProprietaFinestra = {
  recupero?: Record<string, "promosso" | "bocciato"> | undefined;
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
  /** Prefisso dell'anno scolastico per i nomi dei file; vuoto = dalla data del corso. */
  prefisso: string;
  emessi: Emessi;
  immagini: Record<string, string>;
  /** Vero se il salvataggio è riuscito. */
  onSalva: (patch: {
    emessi: Emessi;
    intestazioniEmesse: Record<string, string>;
  }) => Promise<boolean>;
};

/** `cf`: chiave dell'attestato emesso, per contarne le stampe. */
type Foglio = { key: string; cf: string; corso: CorsoAttestato; voce: Voce };

type StatoAnteprima = { lista: Voce[]; indice: number };

export function FinestraAttestati({
  aperta,
  onChiudi,
  dati,
  calc,
  anagrafica,
  classeCorso,
  sedute,
  prefisso,
  emessi,
  immagini,
  onSalva,
  recupero,
}: ProprietaFinestra) {
  const test = useAttestati(sedute, aperta);
  const firma = useFirmaStampa(aperta ? sedute[0] : null);
  const [esclusi, setEsclusi] = useState<ReadonlySet<string>>(new Set());
  const [stampa, setStampa] = useState<{ fogli: Foglio[]; file: string } | null>(null);
  const [anteprima, setAnteprima] = useState<StatoAnteprima | null>(null);
  const [esportando, setEsportando] = useState(false);
  const [esitoPdf, setEsitoPdf] = useState("");
  const firmaAttuale = useRef(firma.firma);
  firmaAttuale.current = firma.firma;

  const calcolate = voci({
    righe: calc.righe,
    esiti: calc.esiti,
    omonimi: calc.omonimiAperti,
    anagrafica,
    classeCorso: classeCorso || dati.classe,
    consegne: test.data?.consegne ?? [],
    recupero,
  });
  // Chi ha già l'attestato resta stampabile anche se il registro è cambiato.
  const tutte = calcolate.map((v) =>
    chiaveEmessa(v, emessi) ? { ...v, idoneo: true, daDefinire: false, motivi: [] } : v,
  );
  const ordinate = perFinestra(tutte);
  const idonei = tutte.filter((v) => v.idoneo);
  const scelti = idonei.filter((v) => !esclusi.has(v.key));
  const listaAnteprima = scelti.length ? scelti : ordinate;

  const { ore } = oreCorso(dati.codice, dati.kind);
  const quando = periodo(dati.blocchi, dati.periodo);
  const argomenti = argomentiSvolti(dati.argomenti, dati.blocchi);
  const corso: CorsoAttestato = {
    kind: dati.kind,
    codice: dati.codice,
    titoloCorso: dati.titoloCorso,
    ore: monteOre(ore),
    periodo: quando.testo,
    emessoIl: "",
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
  const sessoDaControllare = tutte.filter((v) => sessoDiscorde(v.scheda)).map((v) => v.nome);
  const avvisi = [
    ...(sessoDaControllare.length
      ? [
          `Sesso in anagrafica diverso dal codice fiscale (nell'attestato vale il codice fiscale): ${sessoDaControllare.join(", ")}.`,
        ]
      : []),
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

  const [salvando, setSalvando] = useState(false);
  const anno =
    prefisso || prefissoAnno(null, quando.ultima.split("/").reverse().join("-") || undefined);
  const adesso = () => new Date().toISOString();
  // Ultimo stato salvato: dopo un'emissione le proprietà arrivano solo al disegno successivo.
  const ultimi = useRef({ emessi, immagini });
  ultimi.current = { emessi, immagini };
  const salva = (patch: { emessi: Emessi; intestazioniEmesse: Record<string, string> }) => {
    ultimi.current = { emessi: patch.emessi, immagini: patch.intestazioniEmesse };
    return onSalva(patch);
  };
  /** Avvia la stampa e segna una stampa in più su ogni attestato. */
  const stampaFogli = (fogli: Foglio[], nome: string) => {
    setStampa({ fogli, file: nome });
    const u = ultimi.current;
    void salva({
      emessi: conStampa(
        u.emessi,
        fogli.map((x) => x.cf),
      ),
      intestazioniEmesse: u.immagini,
    });
  };

  /** Dall'originale memorizzato al foglio da stampare. */
  const foglio = (e: Emissione, cf: string, key: string, elenco = immagini): Foglio => ({
    key,
    cf,
    corso: { ...e.corso, emessoIl: e.il, intestazione: elenco[e.img] || intestazione },
    voce: { ...e.voce, key, idoneo: true, daDefinire: false, motivi: [], avvisi: [] },
  });

  /** Emette chi non è ancora emesso (con conferma) e restituisce i fogli; null se si annulla. */
  const prepara = async (lista: Voce[]): Promise<Foglio[] | null> => {
    const nuovi = lista.filter((v) => !chiaveEmessa(v, emessi));
    const troppoPresto = nuovi.filter((v) => primaDelTest(adesso(), v.consegna));
    if (troppoPresto.length) {
      window.alert(
        `Non si può emettere prima del giorno del test:\n${troppoPresto.map((v) => v.nome).join("\n")}`,
      );
      return null;
    }
    const ristampa = avvisoRistampa(
      lista.map((v) => {
        const cf = chiaveEmessa(v, emessi);
        return { nome: v.nome, stampe: (cf && emessi[cf]?.stampe) || 0 };
      }),
    );
    if (ristampa && !window.confirm(ristampa)) return null;
    const tuttiEmessi = { ...emessi };
    const tutteImmagini = { ...immagini };
    if (nuovi.length) {
      const il = dataItaliana(adesso());
      const testo = [
        ...avvisi,
        `Stai emettendo ${nuovi.length} attestati con data ${il}.`,
        "Data e contenuto resteranno definitivi. Procedere?",
      ];
      if (!window.confirm(testo.join("\n"))) return null;
      const chiaveImg = chiaveImmagine(dati.intestazione ?? "");
      if (chiaveImg) tutteImmagini[chiaveImg] = dati.intestazione!;
      for (const v of nuovi) {
        const [cf, e] = nuovaEmissione(corso, v, il, dati.intestazione ?? "");
        tuttiEmessi[cf] = e;
      }
      setSalvando(true);
      const salvato = await salva({ emessi: tuttiEmessi, intestazioniEmesse: tutteImmagini });
      setSalvando(false);
      if (!salvato) return null;
    }
    return lista.map((v) => {
      const cf = chiaveEmessa(v, tuttiEmessi)!;
      return foglio(tuttiEmessi[cf]!, cf, v.key, tutteImmagini);
    });
  };
  const avvia = async (lista: Voce[], nome: (fogli: Foglio[]) => string) => {
    const fogli = await prepara(lista);
    if (fogli) stampaFogli(fogli, nome(fogli));
  };

  const correggi = async (v: Voce) => {
    const cf = chiaveEmessa(v, emessi)!;
    if (
      !window.confirm(
        `Correggere l'attestato di ${v.nome} con i dati di adesso? La data “Emesso il” non cambia.`,
      )
    )
      return;
    const [, nuova] = nuovaEmissione(corso, v, emessi[cf]!.il, dati.intestazione ?? "");
    const img = nuova.img ? { ...immagini, [nuova.img]: dati.intestazione! } : immagini;
    // Il conteggio delle stampe resta: serve ad avvisare anche dopo una correzione.
    const stampe = emessi[cf]!.stampe;
    await salva({
      emessi: { ...emessi, [cf]: stampe ? { ...nuova, stampe } : nuova },
      intestazioniEmesse: img,
    });
  };
  const annulla = async (v: Voce) => {
    if (
      !window.confirm(
        `Annullare l'emissione di ${v.nome}? L'originale memorizzato viene cancellato.`,
      )
    )
      return;
    const resto = { ...emessi };
    delete resto[chiaveEmessa(v, emessi)!];
    await salva({ emessi: resto, intestazioniEmesse: immagini });
  };
  // Nel nome del file va la classe dell'alunno (es. "3C LI"), non il testo lungo del corso.
  const nomeSingolo = (x: Foglio) =>
    `${anno}${nomeFileSingolo({ ...file, codice: x.corso.codice, classe: x.voce.classe }, x.voce)}`;
  const nomeUnico = (fogli: Foglio[]) => {
    const classi = [...new Set(fogli.map((x) => x.voce.classe))];
    return `${anno}${nomeFileTutti(classi.length === 1 ? { ...file, classe: classi[0]! } : file)}`;
  };
  const esporta = async (cartella: Cartella | null) => {
    setEsportando(true);
    setEsitoPdf("Preparazione degli attestati…");
    let fatti = 0;
    try {
      const fogli = await prepara(scelti);
      if (!fogli) {
        setEsitoPdf("Operazione annullata.");
        return;
      }
      await salvaPdfSeparati({
        lista: fogli.map((x) => ({ ...x, file: nomeSingolo(x), firma: firmaAttuale.current })),
        cartella,
        nomeZip: nomeUnico(fogli),
        progresso: (n, totale) => {
          fatti = n;
          setEsitoPdf(`${cartella ? "Salvataggio" : "Preparazione PDF"} ${n} di ${totale}…`);
        },
        salvato: async (chiavi) => {
          const u = ultimi.current;
          if (
            !(await salva({ emessi: conStampa(u.emessi, chiavi), intestazioniEmesse: u.immagini }))
          )
            throw new Error(
              "File creati, ma conteggio delle stampe non salvato. Controlla prima di riprovare.",
            );
        },
      });
      setEsitoPdf(
        cartella
          ? `${fatti} PDF salvati nella cartella ${cartella.name}. I file già presenti non vengono sovrascritti.`
          : `Download ZIP avviato: ${fatti} PDF separati. Estrai il pacchetto nella cartella desiderata.`,
      );
    } catch (e) {
      setEsitoPdf(
        `${cartella ? `${fatti} PDF completati. ` : "Nessun ZIP scaricato. "}${e instanceof Error ? e.message : "Salvataggio non riuscito."}`,
      );
    } finally {
      setEsportando(false);
    }
  };
  const avviaSeparati = () => {
    // La cartella deve essere richiesta nel clic: dopo la firma il browser perde il gesto utente.
    void scegliCartella()
      .then((cartella) => firma.richiedi(() => void esporta(cartella)))
      .catch((e) => {
        if (typeof e === "object" && e !== null && "name" in e && e.name === "AbortError") {
          setEsitoPdf("Operazione annullata: nessun PDF salvato.");
          return;
        }
        setEsitoPdf(
          "La scelta della cartella non è disponibile: verrà scaricato un pacchetto ZIP.",
        );
        firma.richiedi(() => void esporta(null));
      });
  };

  const voceAnteprima = anteprima ? (anteprima.lista[anteprima.indice] ?? null) : null;
  const cfAnteprima = voceAnteprima ? chiaveEmessa(voceAnteprima, emessi) : undefined;
  const emissioneAnteprima = cfAnteprima ? emessi[cfAnteprima] : undefined;
  const foglioAnteprima = voceAnteprima
    ? emissioneAnteprima && cfAnteprima
      ? foglio(emissioneAnteprima, cfAnteprima, voceAnteprima.key)
      : {
          key: voceAnteprima.key,
          cf: "",
          corso: { ...corso, emessoIl: dataItaliana(adesso()) },
          voce: voceAnteprima,
        }
    : null;
  const fileAnteprima = foglioAnteprima ? nomeSingolo(foglioAnteprima) : "";

  const apriAnteprimaRiga = (v: Voce) => {
    const indice = ordinate.findIndex((x) => x.key === v.key);
    setAnteprima({ lista: ordinate, indice: indice >= 0 ? indice : 0 });
  };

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
          if (!v && !esportando) {
            setAnteprima(null);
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
              grafica di sfondo attiva per il panna. Per i PDF separati: scegli la cartella su Edge;
              su Firefox scarichi un pacchetto ZIP con tutti gli attestati.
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
                {ordinate.map((v, i, lista) => (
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
                        {chiaveEmessa(v, emessi)
                          ? `Emesso il ${emessi[chiaveEmessa(v, emessi)!]!.il}`
                          : [...v.motivi, ...v.avvisi].join(" · ")}
                      </span>
                      {etichettaStampe(emessi[chiaveEmessa(v, emessi) ?? ""]) && (
                        <span className="shrink-0 rounded-md bg-warning/30 px-2 py-0.5 font-semibold">
                          {etichettaStampe(emessi[chiaveEmessa(v, emessi) ?? ""])}
                        </span>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Anteprima ${v.nome}`}
                        disabled={!!stampa || salvando || esportando}
                        onClick={() => apriAnteprimaRiga(v)}
                      >
                        <Eye className="h-4 w-4" /> Anteprima
                      </Button>
                      {v.idoneo && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!!stampa || salvando || esportando}
                          onClick={() =>
                            firma.richiedi(() => void avvia([v], (fogli) => nomeSingolo(fogli[0]!)))
                          }
                        >
                          Stampa/PDF singolo
                        </Button>
                      )}
                      {chiaveEmessa(v, emessi) && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={!v.scheda || !v.consegna}
                            onClick={() => void correggi(v)}
                          >
                            Correggi errore
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => void annulla(v)}
                          >
                            Annulla emissione
                          </Button>
                        </>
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
            <Button variant="ghost" className="ml-auto" disabled={esportando} onClick={firma.apri}>
              {firma.firma ? "Sostituisci firma" : "Firma del formatore"}
            </Button>
            <Button
              variant="outline"
              disabled={!ordinate.length || !!stampa || salvando || esportando}
              onClick={() => setAnteprima({ lista: listaAnteprima, indice: 0 })}
            >
              <Eye className="h-4 w-4" /> Anteprima attestato
            </Button>
            <Button
              variant="outline"
              disabled={!pronto || !scelti.length || !!stampa || salvando || esportando}
              onClick={avviaSeparati}
            >
              Tutti insieme, un file per ogni alunno
            </Button>
            <Button
              disabled={!pronto || !scelti.length || !!stampa || salvando || esportando}
              onClick={() => firma.richiedi(() => void avvia(scelti, nomeUnico))}
            >
              <FileDown className="h-4 w-4" /> Tutti in un unico PDF
            </Button>
          </div>
          {esitoPdf && (
            <p role="status" className="text-sm">
              {esitoPdf}
            </p>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!anteprima && !!foglioAnteprima}
        onOpenChange={(v) => {
          if (!v) setAnteprima(null);
        }}
      >
        <DialogContent className="flex max-h-[94vh] max-w-[96vw] flex-col">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-3">
              <span>
                Anteprima attestato · {foglioAnteprima?.voce.nome}
                {anteprima ? ` (${anteprima.indice + 1} di ${anteprima.lista.length})` : ""}
              </span>
              {emissioneAnteprima ? (
                <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                  Emesso il {emissioneAnteprima.il}
                </span>
              ) : foglioAnteprima?.voce.consegna ? (
                <span className="rounded-md bg-warning/30 px-2 py-0.5 text-xs font-semibold">
                  Anteprima — non emesso
                </span>
              ) : (
                <span className="rounded-md bg-warning/30 px-2 py-0.5 text-xs font-semibold">
                  Anteprima — test non ancora consegnato
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              Scorri per vedere fronte e retro. L’anteprima non emette l’attestato, non salva nulla
              e non conta una stampa.
            </DialogDescription>
          </DialogHeader>
          <div className="attestati-anteprima min-h-0 flex-1 overflow-auto rounded-md bg-muted p-4">
            <style>{ATTESTATO_CSS + ANTEPRIMA_CSS}</style>
            {foglioAnteprima && (
              <PaginaAttestato
                corso={foglioAnteprima.corso}
                voce={foglioAnteprima.voce}
                file={fileAnteprima}
                firmaDocenteImg={firma.firma}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {anteprima && anteprima.lista.length > 1 && (
              <>
                <Button
                  variant="outline"
                  disabled={anteprima.indice <= 0}
                  onClick={() =>
                    setAnteprima((a) => (a ? { ...a, indice: Math.max(0, a.indice - 1) } : null))
                  }
                >
                  <ChevronLeft className="h-4 w-4" /> Precedente
                </Button>
                <Button
                  variant="outline"
                  disabled={anteprima.indice >= anteprima.lista.length - 1}
                  onClick={() =>
                    setAnteprima((a) =>
                      a ? { ...a, indice: Math.min(a.lista.length - 1, a.indice + 1) } : null,
                    )
                  }
                >
                  Successivo <ChevronRight className="h-4 w-4" />
                </Button>
              </>
            )}
            <Button className="ml-auto" onClick={() => setAnteprima(null)}>
              Chiudi anteprima
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {stampa &&
        createPortal(
          <div className="attestati-stampa">
            <style>{STAMPA_CSS + ATTESTATO_CSS}</style>
            {stampa.fogli.map((x) => (
              <PaginaAttestato
                key={x.key}
                corso={x.corso}
                voce={x.voce}
                file={stampa.file}
                firmaDocenteImg={firma.firma}
              />
            ))}
          </div>,
          document.body,
        )}
      <FinestraFirma {...firma.finestra} />
    </>
  );
}
