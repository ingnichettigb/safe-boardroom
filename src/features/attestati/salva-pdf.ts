/* File: salva-pdf.ts | Percorso: src/features/attestati/salva-pdf.ts
 * Revisione: 01 | Data revisione: 31/12/2026
 * Scopo: cartella autorizzata o ZIP locale, nessuna sovrascrittura e conteggio dei soli file salvati. */
import { zipSync } from "fflate";
import { creaPdfAttestato, type PdfAttestato } from "./pdf-attestato";

export type Cartella = {
  name: string;
  getFileHandle: (
    name: string,
    options?: { create: boolean },
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Uint8Array) => Promise<void>;
      close: () => Promise<void>;
      abort: () => Promise<void>;
    }>;
  }>;
};
/** Chiamare direttamente dal clic, prima di ogni attesa: Edge richiede il gesto dell'utente. */
export function scegliCartella(): Promise<Cartella | null> {
  const picker = (
    window as Window & { showDirectoryPicker?: (options: { mode: string }) => Promise<Cartella> }
  ).showDirectoryPicker;
  return picker ? picker.call(window, { mode: "readwrite" }) : Promise.resolve(null);
}
export function scaricaPacchetto(bytes: Uint8Array, nome: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
async function nomeLibero(cartella: Cartella, base: string) {
  for (let n = 1; n < 10000; n++) {
    const nome = `${base}${n === 1 ? "" : `_${n}`}.pdf`;
    try {
      await cartella.getFileHandle(nome);
    } catch (e) {
      if (typeof e === "object" && e !== null && "name" in e && e.name === "NotFoundError")
        return nome;
      throw e;
    }
  }
  throw new Error("Troppi file con lo stesso nome nella cartella scelta.");
}
export type LavoroPdf = PdfAttestato & { cf: string };
export async function salvaPdfSeparati({
  lista,
  cartella,
  nomeZip,
  progresso,
  salvato,
  genera = creaPdfAttestato,
  scarica = scaricaPacchetto,
}: {
  lista: readonly LavoroPdf[];
  cartella: Cartella | null;
  nomeZip: string;
  progresso: (fatti: number, totale: number) => void;
  salvato: (chiavi: string[]) => Promise<void>;
  genera?: typeof creaPdfAttestato;
  scarica?: typeof scaricaPacchetto;
}) {
  const zip: Record<string, Uint8Array> = {};
  const chiavi: string[] = [];
  const nomi = new Set<string>();
  for (const x of lista) {
    const bytes = await genera(x);
    if (cartella) {
      const nome = await nomeLibero(cartella, x.file);
      const handle = await cartella.getFileHandle(nome, { create: true });
      const stream = await handle.createWritable();
      try {
        await stream.write(bytes);
        await stream.close();
      } catch (e) {
        await stream.abort().catch(() => undefined);
        throw e;
      }
      await salvato([x.cf]);
    } else {
      let n = 1,
        nome = `${x.file}.pdf`;
      while (nomi.has(nome)) nome = `${x.file}_${++n}.pdf`;
      nomi.add(nome);
      zip[nome] = bytes;
    }
    chiavi.push(x.cf);
    progresso(chiavi.length, lista.length);
  }
  if (!cartella && chiavi.length) {
    scarica(zipSync(zip, { level: 0 }), nomeZip);
    await salvato(chiavi);
  }
  return chiavi.length;
}
