/* File: src/features/ingresso/memoria.ts | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: ricorda nome e corso sul telefono */
export function leggi(chiave: string): string {
  try {
    return localStorage.getItem(chiave) ?? "";
  } catch {
    return "";
  }
}
export function scrivi(chiave: string, valore: string) {
  try {
    localStorage.setItem(chiave, valore);
  } catch {
    /* memoria non disponibile: si riscrive il nome */
  }
}
