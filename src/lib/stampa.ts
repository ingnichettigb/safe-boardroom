/* File: src/lib/stampa.ts | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: stampa con un nome file proposto */
/** Il nome del PDF proposto dal browser è il titolo della pagina. */
export function stampaConNome(nome: string) {
  const prima = document.title;
  document.title = nome;
  window.print();
  document.title = prima;
}
