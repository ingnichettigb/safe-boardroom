/* File: pdf-attestato.ts | Percorso: src/features/attestati/pdf-attestato.ts
 * Revisione: 01 | Data revisione: 31/12/2026
 * Scopo: PDF nativo fronte/retro, testo selezionabile e sfondo panna stampabile. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import intestazioneLarga from "@/features/registro/assets/intestazione-aselli-larga.png";
import { CORSI } from "@/features/registro/corsi";
import { rischioAttestato } from "@/features/specifico_4h/rischio";
import {
  dataItaliana,
  dataNascita,
  genere,
  progressivo,
  RIGA_NORMA,
  RIGA_VALIDITA,
  ruolo,
  sessoAttestato,
  sottotitoloAttestato,
  type Voce,
} from "./dati";
import type { CorsoAttestato } from "./PaginaAttestato";

export const PANNA = "#FBEFCE";
const MM = 72 / 25.4,
  W = 297 * MM,
  H = 210 * MM;
const NERO = rgb(0, 0, 0),
  BLU = rgb(0, 0.28, 1),
  ROSSO = rgb(0.88, 0, 0);
export type PdfAttestato = {
  corso: CorsoAttestato;
  voce: Voce;
  file: string;
  firma?: string | null;
};

export async function creaPdfAttestato({ corso, voce, file, firma }: PdfAttestato) {
  const doc = await PDFDocument.create();
  doc.setTitle(file);
  const normale = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const corsivo = await doc.embedFont(StandardFonts.HelveticaOblique);
  const ammessi = new Set(normale.getCharacterSet());
  const pulisci = (t: string) =>
    Array.from(t.replace(/\s+/g, " "))
      .map((c) => (ammessi.has(c.codePointAt(0)!) ? c : "?"))
      .join("");
  const righe = (t: string, f: PDFFont, size: number, width: number) => {
    const out: string[] = [];
    let r = "";
    for (const parola of pulisci(t).split(" ")) {
      const prova = r ? `${r} ${parola}` : parola;
      if (r && f.widthOfTextAtSize(prova, size) > width) {
        out.push(r);
        r = parola;
      } else r = prova;
    }
    return [...out, r];
  };
  const immagine = async (src: string): Promise<PDFImage> => {
    const response = await fetch(src);
    if (!response.ok) throw new Error("Immagine dell'attestato non leggibile.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes[0] === 0x89 ? doc.embedPng(bytes) : doc.embedJpg(bytes);
  };
  const logo = await immagine(corso.intestazione);
  const autografa = firma ? await immagine(firma) : null;
  const pagina = () => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({
      x: 0,
      y: 0,
      width: W,
      height: H,
      color: rgb(251 / 255, 239 / 255, 206 / 255),
    });
    const testo = pulisci(`${file}.pdf`);
    p.drawText(testo, {
      x: 13 * MM,
      y: 5 * MM,
      size: Math.min(6.5, (W - 26 * MM) / Math.max(normale.widthOfTextAtSize(testo, 1), 1)),
      font: normale,
      color: NERO,
    });
    return p;
  };
  const fronte = pagina();
  const x = 28 * MM,
    width = W - 2 * x;
  let top = H - 10 * MM;
  const testo = (t: string, xx: number, yy: number, size = 10, f = normale, color = NERO) =>
    fronte.drawText(pulisci(t), { x: xx, y: yy, size, font: f, color });
  const centro = (t: string, size: number, f = bold, color = NERO) => {
    for (const r of righe(t, f, size, width)) {
      top -= size + 2;
      testo(r, (W - f.widthOfTextAtSize(r, size)) / 2, top, size, f, color);
    }
  };
  testo("Soggetto che ha erogato il corso", x, top - 10, 10, bold);
  top -= 17;
  const logoMaxW = corso.intestazione === intestazioneLarga ? width : Math.min(width, 176 * MM);
  const logoScale = Math.min(logoMaxW / logo.width, (45 * MM) / logo.height);
  const logoW = logo.width * logoScale,
    logoH = logo.height * logoScale;
  fronte.drawImage(logo, { x: (W - logoW) / 2, y: top - logoH, width: logoW, height: logoH });
  top -= logoH + 13;
  testo(voce.classe, x, top);
  const nr = progressivo(corso.codice, voce.posizione, voce.totale);
  testo(nr, x + width - bold.widthOfTextAtSize(pulisci(nr), 10), top, 10, bold);
  top -= 4;
  centro("ATTESTATO DI FREQUENZA", 18);
  centro(RIGA_NORMA, 9);
  top -= 5;
  // Ogni riga cresce quanto serve: nessun campo viene tagliato.
  const riga = (parti: readonly { t: string; b?: boolean; quota: number }[], size = 9.5) => {
    const celle = parti.map((p) => ({ ...p, font: p.b ? bold : normale, w: width * p.quota }));
    const testi = celle.map((c) => righe(c.t, c.font, size, c.w - 8));
    const h = Math.max(6 * MM, Math.max(...testi.map((r) => r.length)) * (size + 2) + 5);
    fronte.drawRectangle({ x, y: top - h, width, height: h, borderColor: BLU, borderWidth: 0.65 });
    let xx = x + 4;
    celle.forEach((c, i) => {
      testi[i]!.forEach((r, k) => testo(r, xx, top - size - 3 - k * (size + 2), size, c.font));
      xx += c.w;
    });
    top -= h;
  };
  const g = genere(sessoAttestato(voce.scheda));
  riga([
    { t: `Si attesta che ${g.sig}`, b: true, quota: 0.25 },
    { t: voce.nome, b: true, quota: 0.39 },
    { t: `Codice Fiscale ${voce.scheda?.fiscal_code ?? ""}`, b: true, quota: 0.36 },
  ]);
  riga([
    { t: `${g.nato} ${voce.scheda?.birth_place ?? ""}`, quota: 0.7 },
    { t: `il ${dataNascita(voce.scheda?.birth_date ?? null)}`, quota: 0.3 },
  ]);
  riga([
    {
      t: `RUOLO   ${voce.ruolo ?? ruolo(corso.kind, voce.qualifica ?? voce.classe)}`,
      b: true,
      quota: 1,
    },
  ]);
  riga([{ t: "ha frequentato il corso di formazione", b: true, quota: 1 }]);
  const titoli = [
    corso.titoloCorso,
    sottotitoloAttestato(corso.kind),
    CORSI[corso.kind].accordo ??
      "(come da Accordo “Stato-Regioni” del 17/04/2025 con verifica di apprendimento)",
  ];
  const linee = titoli.map((t, i) => righe(t, bold, i === 0 ? 14 : 10, width - 12));
  const hTitolo = linee.reduce((a, r, i) => a + r.length * (i === 0 ? 16 : 12), 8);
  fronte.drawRectangle({
    x,
    y: top - hTitolo,
    width,
    height: hTitolo,
    borderColor: BLU,
    borderWidth: 0.65,
  });
  let yy = top - 4;
  linee.forEach((rs, i) =>
    rs.forEach((r) => {
      const sz = i === 0 ? 14 : 10;
      yy -= sz + 2;
      testo(r, (W - bold.widthOfTextAtSize(r, sz)) / 2, yy, sz, bold, ROSSO);
    }),
  );
  top -= hTitolo;
  riga([
    { t: `Monte ore frequentato ${corso.ore}`, b: true, quota: 0.42 },
    { t: `Periodo di svolgimento del corso ${corso.periodo}`, b: true, quota: 0.58 },
  ]);
  const rischio = rischioAttestato(corso.kind, corso.codice);
  riga(
    [
      { t: `Settore di riferimento ${corso.ateco}${rischio ? ` – ${rischio}` : ""}`, quota: 0.53 },
      {
        t: `data superamento del test finale ${voce.consegna ? dataItaliana(voce.consegna.submitted_at) : ""}`,
        quota: 0.47,
      },
    ],
    9,
  );
  riga(
    [
      { t: `Soggetto che ha organizzato il corso ${corso.organizzatore}`, quota: 0.56 },
      { t: `Modalità di erogazione del corso: ${corso.modalita}`, quota: 0.44 },
    ],
    9,
  );
  riga([{ t: `Sede del corso ${corso.sede}`, quota: 1 }]);
  riga([{ t: RIGA_VALIDITA, quota: 1 }], 8);
  riga([{ t: `N° progressivo di registrazione ${nr}`, quota: 1 }]);
  const firmaH = 23 * MM;
  fronte.drawRectangle({
    x,
    y: top - firmaH,
    width,
    height: firmaH,
    borderColor: BLU,
    borderWidth: 0.65,
  });
  fronte.drawLine({
    start: { x: W / 2, y: top },
    end: { x: W / 2, y: top - firmaH },
    color: BLU,
    thickness: 0.65,
  });
  testo("Docente che ha erogato il corso RSPP", x + 4, top - 12, 9);
  testo(corso.docente, x + 4, top - 24, 9);
  if (autografa) {
    const scale = Math.min((60 * MM) / autografa.width, (7 * MM) / autografa.height);
    fronte.drawImage(autografa, {
      x: x + 4,
      y: top - 49,
      width: autografa.width * scale,
      height: autografa.height * scale,
    });
  } else testo("f.to digitalmente", x + 4, top - 38, 9, corsivo);
  const dx = W / 2 + 4,
    dw = width / 2 - 8;
  let dy = top - 12;
  for (const t of [
    `(Datore di Lavoro ${corso.datore})`,
    "f.to Digitalmente",
    "“Firma autografa omessa ai sensi dell’art. 3 del D. Lgs. n. 39/1993”.",
  ])
    for (const r of righe(t, corsivo, 8, dw)) {
      testo(r, dx, dy, 8, corsivo);
      dy -= 10;
    }
  top -= firmaH;
  riga([
    { t: `luogo ${corso.luogo}`, quota: 0.5 },
    { t: `Emesso il ${corso.emessoIl}`, quota: 0.5 },
  ]);
  if (top < 12 * MM)
    throw new Error(
      "I dati dell'attestato superano la prima pagina: controlla i testi prima di salvare.",
    );

  const retro = pagina();
  retro.drawText("Contenuti del corso:", { x: 30 * MM, y: H - 28 * MM, size: 13, font: bold });
  const cols = corso.argomenti.length > 60 ? 3 : corso.argomenti.length > 20 ? 2 : 1;
  const sx = 30 * MM,
    cw = (W - 2 * sx - (cols - 1) * 12 * MM) / cols;
  const limite = 18 * MM,
    cima = H - 35 * MM;
  // Riduce la dimensione solo se necessario, senza perdere gli argomenti.
  let size = cols === 3 ? 8 : 10;
  let blocchi: string[][] = [];
  for (;;) {
    blocchi = corso.argomenti.map((a) => righe(a, normale, size, cw));
    const altezza = blocchi.reduce((a, rs) => a + rs.length * (size + 2) + 5, 0);
    if (altezza <= (cima - limite) * cols || size <= 6) break;
    size -= 0.5;
  }
  const totale = blocchi.reduce((a, rs) => a + rs.length * (size + 2) + 5, 0);
  const target = Math.ceil(totale / cols);
  let col = 0,
    y = cima;
  for (const rs of blocchi) {
    const alta = rs.length * (size + 2) + 5;
    if (col < cols - 1 && y < cima && (cima - y + alta > target || y - alta < limite)) {
      col++;
      y = cima;
    }
    if (y - alta < limite)
      throw new Error(
        "Gli argomenti superano il retro dell'attestato: riduci il testo prima di salvare.",
      );
    for (const r of rs) {
      retro.drawText(r, { x: sx + col * (cw + 12 * MM), y, size, font: normale });
      y -= size + 2;
    }
    y -= 5;
  }
  return doc.save();
}
