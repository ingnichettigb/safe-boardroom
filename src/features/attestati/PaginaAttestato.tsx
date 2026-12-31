/* ==========================================================================
 * Titolo:         PaginaAttestato.tsx
 * Revisione:      05
 * Data revisione: 31/12/2026
 * Percorso:       src/features/attestati/PaginaAttestato.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Attestato di un partecipante: due pagine A4 orizzontali.
 * Modifiche:      30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 *                 27/12/2026 - Ruolo memorizzato; "il Sig./la Sig.ra" dal codice fiscale.
 *                 31/12/2026: sfondo panna #FBEFCE visibile e stampabile.
 *                 31/12/2026: firma grafica del formatore al posto di «f.to digitalmente» del docente.
 * ========================================================================== */
import {
  dataItaliana,
  dataNascita,
  genere,
  RIGA_NORMA,
  RIGA_VALIDITA,
  ruolo,
  sessoAttestato,
  sottotitoloAttestato,
  progressivo,
  type Voce,
} from "./dati";
import { CORSI, type CorsoKind } from "@/features/registro/corsi";
import { rischioAttestato } from "@/features/specifico_4h/rischio";
import intestazioneLarga from "@/features/registro/assets/intestazione-aselli-larga.png";

export type CorsoAttestato = {
  kind: CorsoKind;
  codice: string;
  titoloCorso: string;
  ore: string;
  periodo: string;
  /** "Emesso il": fissata alla prima emissione. */
  emessoIl: string;
  modalita: string;
  ateco: string;
  organizzatore: string;
  /** Solo l'indirizzo. */
  sede: string;
  docente: string;
  datore: string;
  luogo: string;
  intestazione: string;
  argomenti: readonly string[];
};

/** Stili propri, in millimetri: non dipendono dal resto dell'app. */
export const ATTESTATO_CSS = `
.att-pagina{box-sizing:border-box;width:297mm;height:209mm;overflow:hidden;position:relative;background:#FBEFCE;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.25;break-after:page;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.att-pagina:last-child{break-after:auto}
.att-pagina *{box-sizing:border-box;margin:0;padding:0}
.att-pagina h1,.att-pagina h2{font-family:inherit;letter-spacing:normal}
.att-fronte{padding:10mm 28mm 0}
.att-erogatore{font-weight:700}
.att-intestazione{display:block;width:176mm;height:auto;margin:1mm auto 0!important}
.att-intestazione.att-larga{width:100%}
.att-fascia{display:flex;justify-content:space-between;margin-top:1mm!important}
.att-titolo{text-align:center;font-size:18pt;font-weight:700;margin-top:1mm!important}
.att-norma{text-align:center;font-size:9pt;font-weight:700;margin-bottom:1.5mm!important}
.att-riga{display:flex;gap:3mm;border:1px solid #0047ff;border-bottom:0;padding:.8mm 1.5mm!important;min-height:6mm;align-items:center}
.att-riga b{white-space:nowrap}
.att-spazio{flex:1}
.att-corso{display:block;text-align:center;color:#e00;font-weight:700;padding:2mm!important}
.att-corso p:first-child{font-size:16pt}
.att-corso p:last-child{font-size:11pt;margin-top:1mm!important}
.att-firme{display:flex;border:1px solid #0047ff;border-bottom:0}
.att-firme>div{width:50%;padding:1mm 1.5mm!important;min-height:17mm}
.att-firme>div+div{border-left:1px solid #0047ff;text-align:center}
.att-ultima{border-bottom:1px solid #0047ff}
.att-firma{display:block;height:7mm;max-width:60mm;object-fit:contain;object-position:left}
.att-nota{font-size:7.5pt;font-style:italic}
.att-file{position:absolute;left:13mm;bottom:5mm;font-size:6.5pt}
.att-retro{padding:28mm 30mm 0}
.att-retro h2{font-size:13pt;font-weight:700;margin-bottom:4mm!important}
.att-retro ul{list-style:none;column-gap:12mm;column-fill:balance}
.att-retro li{break-inside:avoid;margin-bottom:1.6mm!important}
`;

export function PaginaAttestato({
  corso,
  voce,
  file,
  firmaDocenteImg,
}: {
  corso: CorsoAttestato;
  voce: Voce;
  file: string;
  firmaDocenteImg?: string | null | undefined;
}) {
  const s = voce.scheda;
  const rischio = rischioAttestato(corso.kind, corso.codice);
  const g = genere(sessoAttestato(s));
  const n = progressivo(corso.codice, voce.posizione, voce.totale);
  const colonne = corso.argomenti.length > 60 ? 3 : corso.argomenti.length > 20 ? 2 : 1;
  const piede = <p className="att-file">{file}.pdf</p>;
  return (
    <>
      <section className="att-pagina att-fronte" data-pagina="attestato">
        <p className="att-erogatore">Soggetto che ha erogato il corso</p>
        <img
          className={
            corso.intestazione === intestazioneLarga
              ? "att-intestazione att-larga"
              : "att-intestazione"
          }
          src={corso.intestazione}
          alt="Intestazione della scuola"
        />
        <div className="att-fascia">
          <span>{voce.classe}</span>
          <b>{n}</b>
        </div>
        <h1 className="att-titolo">ATTESTATO DI FREQUENZA</h1>
        <p className="att-norma">{RIGA_NORMA}</p>
        <div className="att-riga">
          <b>Si attesta che {g.sig}</b>
          <b className="att-spazio">{voce.nome}</b>
          <b>Codice Fiscale</b>
          <b>{s?.fiscal_code}</b>
        </div>
        <div className="att-riga">
          <b>{g.nato}</b>
          <span className="att-spazio">{s?.birth_place}</span>
          <b>il</b>
          <span>{dataNascita(s?.birth_date ?? null)}</span>
        </div>
        <div className="att-riga">
          <b>RUOLO</b>
          <b>{voce.ruolo ?? ruolo(corso.kind, voce.qualifica ?? voce.classe)}</b>
        </div>
        <div className="att-riga">
          <b>ha frequentato il corso di formazione</b>
        </div>
        <div className="att-riga att-corso">
          <p>{corso.titoloCorso}</p>
          <p>
            {sottotitoloAttestato(corso.kind)}
            {CORSI[corso.kind].accordo ? (
              <>
                <br />
                {CORSI[corso.kind].accordo}
              </>
            ) : (
              " (come da Accordo “Stato-Regioni” del 17/04/2025 con verifica di apprendimento)"
            )}
          </p>
        </div>
        <div className="att-riga">
          <b>Monte ore frequentato</b>
          <span>{corso.ore}</span>
          <b>Periodo di svolgimento del corso</b>
          <b>{corso.periodo}</b>
        </div>
        <div className="att-riga">
          <b>Settore di riferimento</b>
          <span className="att-spazio">
            {corso.ateco}
            {rischio ? ` – ${rischio}` : ""}
          </span>
          <span>
            data superamento del test finale{" "}
            {voce.consegna ? dataItaliana(voce.consegna.submitted_at) : ""}
          </span>
        </div>
        <div className="att-riga">
          <b>Soggetto che ha organizzato il corso</b>
          <span className="att-spazio">{corso.organizzatore}</span>
          <span>Modalità di erogazione del corso: {corso.modalita}</span>
        </div>
        <div className="att-riga">
          <b>Sede del corso</b>
          <span>{corso.sede}</span>
        </div>
        <div className="att-riga">
          <span>{RIGA_VALIDITA}</span>
        </div>
        <div className="att-riga">
          <b>N° progressivo di registrazione</b>
          <span>{n}</span>
        </div>
        <div className="att-firme">
          <div>
            <p>Docente che ha erogato il corso RSPP</p>
            <p>{corso.docente}</p>
            {firmaDocenteImg ? (
              <img
                data-firma
                src={firmaDocenteImg}
                alt="Firma del formatore"
                className="att-firma"
              />
            ) : (
              <p>
                <i>f.to digitalmente</i>
              </p>
            )}
          </div>
          <div>
            <p>(Datore di Lavoro {corso.datore})</p>
            <p>
              <i>f.to Digitalmente</i>
            </p>
            <p className="att-nota">
              “Firma autografa omessa ai sensi dell’art. 3 del D. Lgs. n. 39/1993”.
            </p>
          </div>
        </div>
        <div className="att-riga att-ultima">
          <b>luogo</b>
          <span className="att-spazio">{corso.luogo}</span>
          <b>Emesso il</b>
          <span className="att-spazio">{corso.emessoIl}</span>
        </div>
        {piede}
      </section>
      <section className="att-pagina att-retro" data-pagina="contenuti">
        <h2>Contenuti del corso:</h2>
        <ul style={{ columnCount: colonne, fontSize: colonne === 3 ? "8pt" : "10pt" }}>
          {corso.argomenti.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
        {piede}
      </section>
    </>
  );
}
