/* File: attestati-pdf.test.ts | Percorso: src/test/attestati-pdf.test.ts
 * Revisione: 01 | Data revisione: 31/12/2026
 * Scopo: PDF panna per tutti i corsi; ZIP e cartella senza sovrascrivere, contare errori o annullamenti. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { PDFDocument, PDFRawStream, PDFArray, decodePDFRawStream } from "pdf-lib";
import { unzipSync } from "fflate";
import { CORSI, type CorsoKind } from "@/features/registro/corsi";
import { creaPdfAttestato, type PdfAttestato } from "@/features/attestati/pdf-attestato";
import { salvaPdfSeparati, scegliCartella, type Cartella } from "@/features/attestati/salva-pdf";

const png = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
    "base64",
  ),
);
const dati = (kind: CorsoKind = "base"): PdfAttestato => ({
  file: `26-27_06_${kind}_ROSSI_MARIO_3A_26_FGLB04_S1_1-22`,
  firma: "firma.png",
  corso: {
    kind,
    codice: kind === "specifico_4h" ? "26_FSLPI04_S1" : "26_FGLB04_S1",
    titoloCorso: "CORSO DI FORMAZIONE IN MATERIA DI SALUTE E SICUREZZA SUL LAVORO",
    ore: "04/04",
    periodo: "01/12/2026",
    emessoIl: "31/12/2026",
    modalita: "in presenza",
    ateco: "P 85.31",
    organizzatore: "Liceo Scientifico Aselli",
    sede: "Via Palestro 31, Cremona",
    docente: "Ing. Nichetti GB",
    datore: "Dirigente Scolastico",
    luogo: "Cremona",
    intestazione: "logo.png",
    argomenti: [...CORSI[kind].argomenti],
  },
  voce: {
    key: "r1",
    nome: "ROSSI MARIO",
    posizione: 1,
    totale: 22,
    classe: "3A LIC",
    scheda: {
      id: "a1",
      fiscal_code: "RSSMRA08A01D150A",
      first_name: "MARIO",
      last_name: "ROSSI",
      class_name: "3A LIC",
      birth_place: "CREMONA",
      birth_date: "2008-01-01",
      sex: "M",
    },
    consegna: {
      cf: "RSSMRA08A01D150A",
      submitted_at: "2026-12-01T10:00:00Z",
      score: 30,
      domande: 30,
    },
    idoneo: true,
    daDefinire: false,
    motivi: [],
    avvisi: [],
  },
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PDF attestati", () => {
  it.each(Object.keys(CORSI) as CorsoKind[])(
    "%s: due pagine A4 orizzontali, panna su entrambe, testo e firma",
    async (kind) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(png)),
      );
      const pdf = await PDFDocument.load(await creaPdfAttestato(dati(kind)));
      expect(pdf.getPageCount()).toBe(2);
      for (const [index, page] of pdf.getPages().entries()) {
        expect(page.getWidth()).toBeCloseTo(841.89, 1);
        expect(page.getHeight()).toBeCloseTo(595.28, 1);
        const contents = page.node.Contents() as PDFArray;
        const streams = contents.asArray().map((ref) => pdf.context.lookup(ref) as PDFRawStream);
        const text = streams
          .map((obj) => {
            try {
              return new TextDecoder().decode(decodePDFRawStream(obj as PDFRawStream).decode());
            } catch {
              return "";
            }
          })
          .join("\n");
        expect(text).toContain("0.984313725490196");
        expect(text).toContain("0.9372549019607843");
        expect(text).toContain("0.807843137254902");
        expect(text).toContain("BT");
        if (index === 0) expect(text.match(/ Do/g)?.length).toBe(2);
      }
    },
  );
  it("interrompe la generazione se l'intestazione non è leggibile", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    await expect(creaPdfAttestato(dati())).rejects.toThrow("Immagine");
  });
});

const lavori = () => [
  { ...dati(), cf: "a", file: "ROSSI" },
  { ...dati(), cf: "b", file: "BIANCHI" },
];
const manca = () => new DOMException("missing", "NotFoundError");
const args = () => ({
  lista: lavori(),
  cartella: null as Cartella | null,
  nomeZip: "ATTESTATI",
  progresso: vi.fn(),
  salvato: vi.fn(async (_keys: string[]) => {}),
  genera: vi.fn(async () => new Uint8Array([1, 2, 3])),
  scarica: vi.fn(),
});

describe("Salvataggio separato", () => {
  it("Firefox: un solo ZIP contiene tutti i nomi e conta dopo il download", async () => {
    const a = args();
    await salvaPdfSeparati(a);
    expect(a.scarica).toHaveBeenCalledTimes(1);
    const [bytes, nome] = a.scarica.mock.calls[0]! as unknown as [Uint8Array, string];
    expect(nome).toBe("ATTESTATI");
    expect(Object.keys(unzipSync(bytes))).toEqual(["ROSSI.pdf", "BIANCHI.pdf"]);
    expect(a.salvato).toHaveBeenCalledWith(["a", "b"]);
    expect(a.progresso).toHaveBeenLastCalledWith(2, 2);
  });
  it("Edge: chiude ogni PDF prima del successivo, senza sovrascrivere un file presente", async () => {
    const a = args();
    const eventi: string[] = [];
    a.cartella = {
      name: "Corso",
      getFileHandle: vi.fn(async (nome, options) => {
        if (!options?.create) {
          if (nome === "ROSSI.pdf")
            return {
              createWritable: async () => {
                throw Error("non scrivere");
              },
            };
          throw manca();
        }
        return {
          createWritable: async () => ({
            write: async () => {
              eventi.push(`write ${nome}`);
            },
            close: async () => {
              eventi.push(`close ${nome}`);
            },
            abort: async () => {},
          }),
        };
      }),
    };
    await salvaPdfSeparati(a);
    expect(eventi).toEqual([
      "write ROSSI_2.pdf",
      "close ROSSI_2.pdf",
      "write BIANCHI.pdf",
      "close BIANCHI.pdf",
    ]);
    expect(a.salvato.mock.calls).toEqual([[["a"]], [["b"]]]);
    expect(a.scarica).not.toHaveBeenCalled();
  });
  it("un errore sul secondo file non conta quel file né i successivi", async () => {
    const a = args();
    a.genera
      .mockImplementationOnce(async () => new Uint8Array([1]))
      .mockRejectedValueOnce(Error("errore"));
    a.cartella = {
      name: "Corso",
      getFileHandle: async (_nome, opts) => {
        if (!opts?.create) throw manca();
        return {
          createWritable: async () => ({
            write: async () => {},
            close: async () => {},
            abort: async () => {},
          }),
        };
      },
    };
    await expect(salvaPdfSeparati(a)).rejects.toThrow("errore");
    expect(a.salvato.mock.calls).toEqual([[["a"]]]);
  });
  it("se un PDF fallisce non scarica ZIP parziali né aumenta i conteggi", async () => {
    const a = args();
    a.genera.mockRejectedValueOnce(Error("errore"));
    await expect(salvaPdfSeparati(a)).rejects.toThrow("errore");
    expect(a.salvato).not.toHaveBeenCalled();
    expect(a.scarica).not.toHaveBeenCalled();
  });
  it("chiede la cartella nel clic e propaga l'annullamento senza fallback", async () => {
    const picker = vi.fn().mockRejectedValue(new DOMException("annullato", "AbortError"));
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: picker });
    await expect(scegliCartella()).rejects.toMatchObject({ name: "AbortError" });
    expect(picker).toHaveBeenCalledWith({ mode: "readwrite" });
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
});
