/**
 * File: secondo-schermo.ts
 * Percorso: src/lib/secondo-schermo.ts
 * Ultima modifica: 2026-12-22
 * Revisione: 01
 * Scopo: apre una finestra direttamente sul monitor esteso (Edge e Chrome)
 */
type Schermo = { availLeft: number; availTop: number; availWidth: number; availHeight: number; isPrimary: boolean };
type Dettagli = { screens: Schermo[]; currentScreen: Schermo };

/**
 * Da chiamare direttamente dal clic. Dove il browser non lo consente (es. Firefox),
 * o senza monitor esteso, apre la solita finestra da trascinare.
 */
export function apriSuSecondoSchermo(url: string, nome: string, opzioni = "popup,width=1280,height=720") {
  const browser = window as Window & { getScreenDetails?: () => Promise<Dettagli> };
  const esteso = (window.screen as Screen & { isExtended?: boolean }).isExtended;
  // Il permesso va chiesto prima di window.open, finché il clic è ancora valido.
  const richiesta = esteso ? browser.getScreenDetails?.() : undefined;
  const finestra = window.open(url, nome, opzioni);
  if (!finestra) return null;
  finestra.focus();
  richiesta
    ?.then(({ screens, currentScreen }) => {
      const altri = screens.filter((s) => s !== currentScreen);
      const meta = altri.find((s) => !s.isPrimary) ?? altri[0];
      if (!meta || finestra.closed) return;
      finestra.moveTo(meta.availLeft, meta.availTop);
      finestra.resizeTo(meta.availWidth, meta.availHeight);
      finestra.focus();
    })
    .catch(() => {
      // Permesso negato: la finestra resta dove si è aperta.
    });
  return finestra;
}
