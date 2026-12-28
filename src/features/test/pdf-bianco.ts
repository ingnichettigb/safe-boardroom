/* File: src/features/test/pdf-bianco.ts | Progetto: SafeBoard | Data: 28/12/2026 (terza riga del titolo per FAI004)
 * Scopo: scarica il test in bianco come PDF A4 di testo vero (modificabile, senza OCR). */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { CORSI } from "@/features/registro/corsi";
import { ACCORDO_CORSO, TITOLO_CORSO } from "@/features/registro/TitoloCorso";
import { domandePerStampa } from "./stampa";
import { NOME_CORSO, type Domanda, type Kind } from "./tipi";

type Dati = { kind: Kind; info: string; domande: readonly Domanda[]; versione: number | null };

const W = 595.28,
  H = 841.89,
  M = 34,
  GAP = 18;
const COL = (W - 2 * M - GAP) / 2;
const LETTERE = ["A", "B", "C", "D"];
const NERO = rgb(0, 0, 0);
const CAMPI =
  "Cognome e Nome _________________________________  Classe __________  Data __________";

export async function creaPdfBianco({ kind, info, domande: tutte, versione }: Dati) {
  const domande = domandePerStampa(tutte);
  const doc = await PDFDocument.create();
  doc.setTitle(`Test ${NOME_CORSO[kind]} in bianco`);
  const normale = await doc.embedFont(StandardFonts.Helvetica);
  const grassetto = await doc.embedFont(StandardFonts.HelveticaBold);
  const ammessi = new Set(normale.getCharacterSet());
  // I font standard PDF non hanno tutti i simboli.
  const pulisci = (t: string) =>
    Array.from(t.replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/→/g, "->").replace(/\s+/g, " "))
      .map((c) => (ammessi.has(c.codePointAt(0)!) ? c : "?"))
      .join("");

  const righe = (t: string, f: PDFFont, s: number, larghezza: number) => {
    const out: string[] = [];
    let riga = "";
    for (const parola of pulisci(t).split(" ")) {
      const prova = riga ? `${riga} ${parola}` : parola;
      if (riga && f.widthOfTextAtSize(prova, s) > larghezza) {
        out.push(riga);
        riga = parola;
      } else riga = prova;
    }
    return [...out, riga];
  };

  let pag!: PDFPage;
  let y = 0;
  const scrivi = (t: string, x: number, yy: number, s = 9, f = normale, color = NERO) =>
    pag.drawText(pulisci(t), { x, y: yy, size: s, font: f, color });
  const centro = (t: string, s: number, f: PDFFont, color = NERO) => {
    for (const r of righe(t, f, s, W - 2 * M)) {
      scrivi(r, (W - f.widthOfTextAtSize(r, s)) / 2, y, s, f, color);
      y -= s + 4;
    }
  };
  const casella = (x: number, yy: number, lato = 7) =>
    pag.drawRectangle({ x, y: yy, width: lato, height: lato, borderColor: NERO, borderWidth: 0.7 });
  const nuovaPagina = () => {
    pag = doc.addPage([W, H]);
    y = H - M - 8;
  };
  const intestazione = (titolo: string) => {
    scrivi(titolo, M, y, 13, grassetto);
    y -= 15;
    scrivi(`${info} · domande ${versione ? `versione ${versione}` : "di serie"}`, M, y);
    y -= 24;
    scrivi(CAMPI, M, y, 10);
    y -= 22;
  };

  // Domande su due colonne; una domanda non viene mai spezzata.
  nuovaPagina();
  centro(TITOLO_CORSO, 10, grassetto, rgb(0.86, 0.15, 0.15));
  centro(CORSI[kind].sottotitolo, 13, grassetto);
  centro(CORSI[kind].accordo ?? ACCORDO_CORSO, 9, normale);
  y -= 8;
  intestazione(`Test ${NOME_CORSO[kind]} — Domande`);
  const avviso =
    "Fai una crocetta sulla risposta e riportala sulla griglia (ultimo foglio). In caso di differenza valgono le crocette sulle domande.";
  for (const r of righe(avviso, grassetto, 9, W - 2 * M)) {
    scrivi(r, M, y, 9, grassetto);
    y -= 12;
  }
  let cima = y - 8;
  let colonna = 0;
  y = cima;
  domande.forEach((d, i) => {
    const testo = righe(`${i + 1}. ${d.testo}`, grassetto, 9, COL);
    const opzioni = d.opzioni.map((o) => righe(o, normale, 9, COL - 30));
    const alta = (testo.length + opzioni.flat().length) * 11 + 8;
    if (y - alta < M) {
      if (colonna === 0) colonna = 1;
      else {
        nuovaPagina();
        colonna = 0;
        cima = y;
      }
      y = cima;
    }
    const x = M + colonna * (COL + GAP);
    for (const r of testo) {
      scrivi(r, x, y, 9, grassetto);
      y -= 11;
    }
    opzioni.forEach((o, k) => {
      casella(x + 8, y - 0.5);
      scrivi(LETTERE[k] ?? "", x + 20, y, 9, grassetto);
      for (const r of o) {
        scrivi(r, x + 30, y);
        y -= 11;
      }
    });
    y -= 8;
  });

  // Ultimo foglio: griglia delle risposte.
  nuovaPagina();
  intestazione(`Test ${NOME_CORSO[kind]} — Griglia delle risposte`);
  scrivi(
    "Firma partecipante ______________________     Firma del formatore ______________________",
    M,
    y,
    10,
  );
  y -= 20;
  pag.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, dashArray: [4, 3] });
  y -= 22;
  const colonne = LETTERE.slice(0, Math.max(...domande.map((d) => d.opzioni.length), 0));
  const meta = Math.ceil(domande.length / 2);
  const alto = y,
    cella = COL / (colonne.length + 1),
    riga = 20;
  const cellaA = (x: number, yy: number, t?: string) => {
    pag.drawRectangle({
      x,
      y: yy,
      width: cella,
      height: riga,
      borderColor: NERO,
      borderWidth: 0.6,
    });
    if (t) scrivi(t, x + (cella - grassetto.widthOfTextAtSize(t, 10)) / 2, yy + 6, 10, grassetto);
  };
  [domande.slice(0, meta), domande.slice(meta)].forEach((gruppo, g) => {
    const x = M + g * (COL + GAP);
    ["N.", ...colonne].forEach((t, k) => cellaA(x + k * cella, alto - riga, t));
    gruppo.forEach((d, i) => {
      const yy = alto - riga * (i + 2);
      cellaA(x, yy, String(g * meta + i + 1));
      colonne.forEach((_, k) => {
        cellaA(x + (k + 1) * cella, yy);
        if (k < d.opzioni.length) casella(x + (k + 1.5) * cella - 5, yy + 5, 10);
      });
    });
  });
  y = alto - riga * (meta + 1) - 34;
  scrivi(`Riservato al formatore — Punteggio: ____ / ${domande.length}`, M, y, 11, grassetto);
  casella(M + 300, y, 10);
  scrivi("Superato", M + 315, y, 11, grassetto);
  casella(M + 390, y, 10);
  scrivi("Non superato", M + 405, y, 11, grassetto);

  return doc.save();
}

export async function scaricaPdfBianco(dati: Dati, nome: string) {
  const byte = await creaPdfBianco(dati);
  const url = URL.createObjectURL(new Blob([byte as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
