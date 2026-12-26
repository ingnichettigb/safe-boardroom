/**
 * File:        PaginaVerbali.tsx
 * Percorso:    src/features/registro/PaginaVerbali.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Le 9 pagine del Fascicolo del corso (0-8): copertina, pagine guida «vedi allegato», docenti, progetto formativo, verbale finale.
 */
import type { ReactNode } from "react";
import { Campo } from "./campi";
import { ANNO_ACCORDO, type DatiVerbali } from "./verbali";
import intestazione from "./assets/intestazione-aselli.png";

type P = { dati: DatiVerbali; set: (p: Partial<DatiVerbali>) => void };

function TitoloRosso({ dati }: Pick<P, "dati">) {
  return (
    <div className="mt-4 text-center text-[12px] font-bold leading-snug text-red-600">
      <p>{dati.titoloCorso}</p>
      <p>{dati.titoloLato}</p>
    </div>
  );
}

function PeriodoCodice({ dati, set }: P) {
  return (
    <div className="mt-3 flex items-end justify-between text-[11px]">
      <div>
        <p>Periodo di svolgimento del corso</p>
        <Campo label="Periodo" value={dati.periodo} onChange={(v) => set({ periodo: v })} className="w-40 text-center text-[13px]" />
      </div>
      <div className="text-right">
        <p>codice del corso</p>
        <Campo label="Codice del corso" value={dati.codiceCorso} onChange={(v) => set({ codiceCorso: v })} className="w-44 text-right text-[13px] font-bold" />
      </div>
    </div>
  );
}

function Foglio({ n, dati, set, titolo, riga = false, larga = false, blocco = true, children }: P & { n: number; titolo: string; riga?: boolean; larga?: boolean; blocco?: boolean; children?: ReactNode }) {
  return (
    <section className={`flex h-full flex-col ${larga ? "p-[8mm]" : "p-[12mm]"} text-[12px] leading-snug`} aria-label={`Pagina ${n}: ${titolo}`}>
      <p className="text-[20px] font-bold leading-none text-red-600">{n}</p>
      <img src={dati.intestazione || intestazione} alt="Intestazione del Liceo Scientifico Statale Gaspare Aselli" className={`mx-auto mt-1 ${larga ? "w-[120mm]" : "w-[170mm]"}`} />
      {riga && (
        <div className="flex items-center justify-between text-[11px]">
          <Campo label="Classe" value={dati.classe} onChange={(v) => set({ classe: v })} className="w-24" />
          <Campo label="Codice del corso" value={dati.codiceCorso} onChange={(v) => set({ codiceCorso: v })} className="w-44 text-right" />
        </div>
      )}
      <h1 className={`${larga ? "mt-2" : "mt-6"} text-center text-[16px] font-bold`}>{titolo}</h1>
      {blocco && (
        <>
          <TitoloRosso dati={dati} />
          <PeriodoCodice dati={dati} set={set} />
        </>
      )}
      {children}
    </section>
  );
}

/** Pagina 0: copertina con l'indice del fascicolo. */
export function PaginaFascicolo({ dati, set }: P) {
  const voci = [
    "dati anagrafici dei partecipanti;",
    "registro presenze con:",
    "elenco dei docenti",
    "progetto formativo e programma del corso.",
    `verbale di verifica finale di cui al paragrafo 4, parte I accordo stato regioni ${ANNO_ACCORDO};`,
    "copia attestati;",
    "questionari gradimento;",
    "test;",
  ];
  return (
    <Foglio n={0} dati={dati} set={set} titolo="FASCICOLO DEL CORSO">
      <p className="mt-6 text-[13px]">
        Per ogni corso di formazione e aggiornamento, il soggetto formatore provvede alla custodia/archiviazione (cartacea o elettronica) della documentazione “Fascicolo del corso”. Tale documentazione deve essere conservata, presso il soggetto formatore, per almeno 10 anni e deve contenere:
      </p>
      <ol className="mt-6 space-y-0.5 text-[13px]">
        {voci.map((v, i) => (
          <li key={v}>
            {i + 1} → {v}
            {i === 1 && (
              <span className="block pl-24">
                firma dei partecipanti;
                <br />
                firma dei docenti;
              </span>
            )}
          </li>
        ))}
      </ol>
    </Foglio>
  );
}

/** Pagine guida: titolo e frase «vedi allegato» (pagine 1, 2, 6, 7, 8). */
export function PaginaGuida({ n, titolo, testo, riga = false, dati, set }: P & { n: number; titolo: string; testo: string; riga?: boolean }) {
  return (
    <Foglio n={n} dati={dati} set={set} titolo={titolo} riga={riga}>
      <p className="mt-10 text-center text-[13px]">{testo}</p>
      {n === 2 && (
        <div className="mt-10 flex justify-center gap-16 text-center text-[12px]">
          <div>
            <p>Docente</p>
            <Campo label="Docente" value={dati.docente} onChange={(v) => set({ docente: v })} className="mt-2 w-56 text-center" />
          </div>
          <div>
            <p>Figura</p>
            <Campo label="Figura" value={dati.figura} onChange={(v) => set({ figura: v })} className="mt-2 w-56 text-center" />
          </div>
        </div>
      )}
    </Foglio>
  );
}

/** Pagina 3: elenco docenti con firma (resta così: si firma tutto dopo). */
export function PaginaDocenti({ dati, set }: P) {
  return (
    <Foglio n={3} dati={dati} set={set} titolo="ELENCO DOCENTI DEL CORSO">
      <div className="mt-14 flex justify-center gap-12 text-center text-[12px]">
        <div>
          <p>Docente</p>
          <Campo label="Docente" value={dati.docente} onChange={(v) => set({ docente: v })} className="mt-2 w-52 text-center" />
        </div>
        <div>
          <p>Figura</p>
          <Campo label="Figura" value={dati.figura} onChange={(v) => set({ figura: v })} className="mt-2 w-52 text-center" />
        </div>
        <div>
          <p>Firma</p>
          <Campo label="Firma" value={dati.firmaDocente} onChange={(v) => set({ firmaDocente: v })} className="mt-2 w-52 border-b-2 border-dashed border-black text-center font-serif text-[14px] italic" />
        </div>
      </div>
    </Foglio>
  );
}

/** Pagina 4: progetto formativo e piano del corso (uguale per tutte le classi dell'anno). */
export function PaginaProgetto({ dati, set }: P) {
  const righe: { k: "approvato" | "protocollato" | "protocollo"; label: string }[] = [
    { k: "approvato", label: "approvato il" },
    { k: "protocollato", label: "protocollato il" },
    { k: "protocollo", label: "Nr di protocollo" },
  ];
  return (
    <Foglio n={4} dati={dati} set={set} titolo="PROGETTO FORMATIVO E PIANO DEL CORSO">
      <p className="mt-14 text-[13px]">Il progetto formativo e piano del corso è contenuto nel documento :</p>
      <p className="mt-3 text-center text-[14px] font-bold">PIANI E PROGETTO FORMATIVO PLAN</p>
      <p className="mt-3 text-[13px]">del {dati.organizzatore}</p>
      <div className="mt-6 space-y-4">
        {righe.map((r) => (
          <div key={r.k} className="flex items-center gap-4">
            <span className="w-32 text-right text-[13px]">{r.label}</span>
            <div className="w-[110mm] bg-[#eceed9] py-2">
              <Campo label={r.label} value={dati[r.k]} onChange={(v) => set({ [r.k]: v } as Partial<DatiVerbali>)} className="w-full text-center text-[13px]" />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[10px] text-gray-500 print:hidden">Valori uguali per tutte le classi: da adeguare ogni anno scolastico in verbali.ts (PROGETTO_FORMATIVO).</p>
    </Foglio>
  );
}

/** Pagina 5 (orizzontale): verbale della verifica finale. */
export function PaginaVerbale({ dati, set }: P) {
  const riga = "mt-2 flex items-end justify-between gap-6 text-[12px]";
  return (
    <Foglio n={5} dati={dati} set={set} titolo="Verbale della verifica finale" riga larga blocco={false}>
      <p className="text-center text-[9px] font-bold">(ai sensi Dell' accordo Stato Regioni {ANNO_ACCORDO} )</p>
      <div className="mt-2 border border-black px-2 py-2 text-center text-[12px] font-bold text-red-600">
        <p>{dati.titoloCorso}</p>
        <p>{dati.titoloLato}</p>
      </div>
      <div className="mt-1">
        <div className={riga}>
          <span>Settore di riferimento <Campo label="ATECO" value={dati.ateco} onChange={(v) => set({ ateco: v })} className="ml-4 w-56" /></span>
          <span>Monte ore <Campo label="Monte ore" value={dati.monteOre} onChange={(v) => set({ monteOre: v })} className="ml-3 w-16" /></span>
        </div>
        <div className={riga}>
          <span>Periodo di svolgimento del corso <Campo label="Periodo" value={dati.periodo} onChange={(v) => set({ periodo: v })} className="ml-4 w-32 font-bold" /></span>
          <span>codice del corso <Campo label="Codice del corso" value={dati.codiceCorso} onChange={(v) => set({ codiceCorso: v })} className="ml-2 w-40 font-bold" /></span>
        </div>
        <div className={riga}>
          <span>elenco ammessi al test : vedi registro <span className="ml-6">Nr iscritti:</span> <Campo label="Numero iscritti" value={dati.iscritti} onChange={(v) => set({ iscritti: v })} className="w-10 text-center" /></span>
          <span>Nr assenti : <Campo label="Numero assenti" value={dati.assenti} onChange={(v) => set({ assenti: v })} className="w-10 text-center" /></span>
        </div>
        <div className={riga}>
          <span>Hanno superato la prova di test: <Campo label="Hanno superato il test" value={dati.superati} onChange={(v) => set({ superati: v })} className="w-10 text-center" /></span>
        </div>
        <div className={riga}>
          <span><b>Soggetto che ha organizzato il corso</b> <Campo label="Organizzatore" value={dati.organizzatore} onChange={(v) => set({ organizzatore: v })} className="ml-3 w-72" /></span>
          <span>data test {dati.periodo}</span>
        </div>
        <div className={riga}>
          <span><b>Sede del test</b> <Campo label="Sede del test" value={dati.sede} onChange={(v) => set({ sede: v })} className="ml-3 w-80" /></span>
        </div>
        <div className={riga}>
          <span>Allegati : TEST di ogni singolo partecipante</span>
          <span>modalità di erogazione del corso: <Campo label="Modalità" value={dati.modalita} onChange={(v) => set({ modalita: v })} className="w-28" /></span>
        </div>
      </div>
      <div className="mt-3 border border-black text-[11px]">
        <div className="grid grid-cols-2">
          <div className="border-r border-black p-2">
            <p>Docente che ha erogato il corso RSPP</p>
            <p>{dati.docente}</p>
            <Campo label="Firma digitale docente" value={dati.firmaDigitale} onChange={(v) => set({ firmaDigitale: v })} className="w-40" />
          </div>
          <div className="p-2 text-center">
            <p>(Datore di Lavoro {dati.datore} )</p>
            <p className="italic">f.to Digitalmente</p>
            <p className="text-[8px] italic">“Firma autografa omessa ai sensi dell’art. 3 del D. Lgs. n. 39/1993”.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-black">
          <p className="border-r border-black p-2"><b>data</b> <span className="ml-6">{dati.periodo}</span></p>
          <p className="p-2"><b>luogo</b> <Campo label="Luogo" value={dati.luogo} onChange={(v) => set({ luogo: v })} className="ml-2 w-32" /></p>
        </div>
      </div>
    </Foglio>
  );
}
