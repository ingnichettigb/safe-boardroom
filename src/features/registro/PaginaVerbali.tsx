/**
 * File:        PaginaVerbali.tsx
 * Percorso:    src/features/registro/PaginaVerbali.tsx
 * Ultima mod.: 31/12/2026
 * Modifica:    31/12/2026: firma del formatore nelle pagine 3 e 5.
 * Scopo:       Le 9 pagine del Fascicolo del corso (0-8): copertina, pagine guida «vedi allegato», docenti, progetto formativo, verbale finale.
 */
import type { ReactNode } from "react";
import { Campo } from "./campi";
import { TitoloCorso } from "./TitoloCorso";
import { ANNO_ACCORDO, type DatiVerbali } from "./verbali";
import intestazione from "./assets/intestazione-aselli.png";

type P = { dati: DatiVerbali; set: (p: Partial<DatiVerbali>) => void };
type ConFirma = P & { firmaDocenteImg?: string | null | undefined };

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

function Foglio({ n, dati, set, titolo, riga = false, blocco = true, children }: P & { n: number; titolo: string; riga?: boolean; blocco?: boolean; children?: ReactNode }) {
  return (
    <section className={`flex h-full flex-col p-[12mm] text-[12px] leading-snug`} aria-label={`Pagina ${n}: ${titolo}`}>
      <p className="text-[20px] font-bold leading-none text-red-600">{n}</p>
      <img src={dati.intestazione || intestazione} alt="Intestazione del Liceo Scientifico Statale Gaspare Aselli" className={`mx-auto mt-1 w-[170mm]`} />
      {riga && (
        <div className="flex items-center justify-between text-[11px]">
          <Campo label="Classe" value={dati.classe} onChange={(v) => set({ classe: v })} className="w-64" />
          <Campo label="Codice del corso" value={dati.codiceCorso} onChange={(v) => set({ codiceCorso: v })} className="w-44 text-right" />
        </div>
      )}
      <h1 className={`mt-6 text-center text-[16px] font-bold`}>{titolo}</h1>
      {blocco && (
        <>
          <TitoloCorso kind={dati.kind} titolo={dati.titoloCorso} sottotitolo={dati.sottotitolo} accordo={dati.accordo} className="mt-4" />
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
export function PaginaDocenti({ dati, set, firmaDocenteImg }: ConFirma) {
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
          {firmaDocenteImg ? (
            <img data-firma src={firmaDocenteImg} alt="Firma del formatore" className="mt-2 h-12 w-52 border-b-2 border-dashed border-cornice object-contain" />
          ) : (
            <Campo label="Firma" value={dati.firmaDocente} onChange={(v) => set({ firmaDocente: v })} className="mt-2 w-52 border-b-2 border-dashed border-cornice text-center font-serif text-[14px] italic" />
          )}
        </div>
      </div>
    </Foglio>
  );
}

/** Pagina 4: progetto formativo e piano del corso (uguale per tutte le classi dell'anno). */
export function PaginaProgetto({ dati, set }: P) {
  // Sola lettura: i valori si cambiano in "Dati scuola".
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
              <p className="text-center text-[13px]">{dati[r.k]}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[10px] text-gray-500 print:hidden">Si modificano in “Dati scuola”, riquadro Progetto formativo.</p>
    </Foglio>
  );
}

function Voce({ nome, forte = false, children }: { nome: string; forte?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center border-b border-cornice/40 py-[5px]">
      <span className={`w-[74mm] shrink-0 ${forte ? "font-bold" : ""}`}>{nome}</span>
      <div className="flex-1">{children}</div>
    </div>
  );
}

/** Pagina 5 (verticale): verbale della verifica finale. */
export function PaginaVerbale({ dati, set, firmaDocenteImg }: ConFirma) {
  const campo = (k: "ateco" | "monteOre" | "periodo" | "codiceCorso" | "iscritti" | "assenti" | "superati" | "organizzatore" | "sede" | "modalita", label: string) => (
    <Campo label={label} value={dati[k]} onChange={(v) => set({ [k]: v } as Partial<DatiVerbali>)} className="w-full" />
  );
  return (
    <Foglio n={5} dati={dati} set={set} titolo="Verbale della verifica finale" riga blocco={false}>
      <p className="text-center text-[9px] font-bold">(ai sensi dell’accordo Stato-Regioni {ANNO_ACCORDO})</p>
      <div className="mt-3 border border-cornice p-2">
        <TitoloCorso kind={dati.kind} titolo={dati.titoloCorso} sottotitolo={dati.sottotitolo} accordo={dati.accordo} />
      </div>
      <div className="mt-3 text-[12px]">
        <Voce nome="Settore di riferimento">{campo("ateco", "ATECO")}</Voce>
        <Voce nome="Monte ore">{campo("monteOre", "Monte ore")}</Voce>
        <Voce nome="Periodo di svolgimento del corso">{campo("periodo", "Periodo")}</Voce>
        <Voce nome="Codice del corso">{campo("codiceCorso", "Codice del corso")}</Voce>
        <Voce nome="Elenco ammessi al test">vedi registro</Voce>
        <Voce nome="Nr iscritti">{campo("iscritti", "Numero iscritti")}</Voce>
        <Voce nome="Nr assenti">{campo("assenti", "Numero assenti")}</Voce>
        <Voce nome="Hanno superato la prova di test">{campo("superati", "Hanno superato il test")}</Voce>
        <Voce nome="Soggetto che ha organizzato il corso" forte>{campo("organizzatore", "Organizzatore")}</Voce>
        <Voce nome="Sede del test" forte>{campo("sede", "Sede del test")}</Voce>
        <Voce nome="Data del test">{dati.periodo}</Voce>
        <Voce nome="Modalità di erogazione del corso">{campo("modalita", "Modalità")}</Voce>
        <Voce nome="Allegati">TEST di ogni singolo partecipante</Voce>
      </div>
      <div className="mt-4 border border-cornice text-[11px]">
        <div className="border-b border-cornice p-2">
          <p>Docente che ha erogato il corso (RSPP)</p>
          <p className="font-bold">{dati.docente}</p>
          {firmaDocenteImg ? (
            <img data-firma src={firmaDocenteImg} alt="Firma del formatore" className="h-8 w-40 object-contain object-left" />
          ) : (
            <Campo label="Firma digitale docente" value={dati.firmaDigitale} onChange={(v) => set({ firmaDigitale: v })} className="w-40" />
          )}
        </div>
        <div className="border-b border-cornice p-2">
          <p>Datore di Lavoro</p>
          <p className="font-bold">{dati.datore}</p>
          <p className="italic">f.to digitalmente</p>
          <p className="text-[9px] italic">“Firma autografa omessa ai sensi dell’art. 3 del D. Lgs. n. 39/1993”.</p>
        </div>
        <div className="flex justify-between p-2">
          <p><b>Luogo</b> <Campo label="Luogo" value={dati.luogo} onChange={(v) => set({ luogo: v })} className="ml-2 w-32" /></p>
          <p><b>Data</b> <span className="ml-4">{dati.periodo}</span></p>
        </div>
      </div>
    </Foglio>
  );
}
