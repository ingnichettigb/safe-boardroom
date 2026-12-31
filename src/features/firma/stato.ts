/* ==========================================================================
 * Titolo:         stato.ts
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/features/firma/stato.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Firma del formatore: limiti e controlli puri, usati da telefono e server.
 * ========================================================================== */

export const PREFISSO_PNG = "data:image/png;base64,";
export const MAX_BYTE_FIRMA = 120 * 1024;
/** Lunghezza massima del data URL: la stessa del vincolo in firma_formatore.sql. */
export const MAX_CARATTERI_FIRMA = PREFISSO_PNG.length + Math.ceil(MAX_BYTE_FIRMA / 3) * 4;

/** PNG vero (intestazione del file), in base64 ed entro il limite. */
export function firmaValida(dato: unknown): dato is string {
  if (typeof dato !== "string" || dato.length > MAX_CARATTERI_FIRMA) return false;
  if (!dato.startsWith(PREFISSO_PNG)) return false;
  const corpo = dato.slice(PREFISSO_PNG.length);
  // "iVBORw0KGgo" sono gli 8 byte iniziali di ogni PNG.
  return corpo.startsWith("iVBORw0KGgo") && /^[A-Za-z0-9+/]+={0,2}$/.test(corpo);
}

/** Impronta SHA-256 in esadecimale: nel database va solo questa, mai il codice del QR. */
export async function improntaCodice(codice: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codice));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
