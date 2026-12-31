/* File: src/lib/stampa.ts | Progetto: SafeBoard | Data: 31/12/2026 | Scopo: stampa con un nome file proposto e attesa delle immagini */
/** Il nome del PDF proposto dal browser è il titolo della pagina. */
export function stampaConNome(nome: string) {
  const prima = document.title;
  document.title = nome;
  window.print();
  document.title = prima;
}

/** Attende che le immagini indicate siano pronte: altrimenti il PDF può uscire senza. */
export async function attendiImmagini(selettore: string): Promise<void> {
  const immagini = [...document.querySelectorAll<HTMLImageElement>(selettore)];
  await Promise.all(immagini.map((i) => i.decode?.().catch(() => undefined)));
}
