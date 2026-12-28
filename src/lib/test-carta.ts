/* File: test-carta.ts | Percorso: src/lib/test-carta.ts | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: regole sulle foto del test su carta. */
export const MAX_PAGINE = 6;
export const MAX_BYTE = 1_500_000;

export function controllaFoto(foto: readonly { size: number; type: string }[]): string | null {
  if (!foto.length) return "Nessuna foto";
  if (foto.length > MAX_PAGINE) return `Al massimo ${MAX_PAGINE} pagine`;
  return foto.every((f) => f.type === "image/jpeg" && f.size > 0 && f.size <= MAX_BYTE)
    ? null
    : "Foto non valida o troppo grande";
}
