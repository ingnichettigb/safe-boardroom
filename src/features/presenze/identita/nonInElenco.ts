/** Ricorda sul telefono che la persona ha confermato di non essere in elenco. */
const chiave = (sessionId: string) => `safeboard-unlisted-${sessionId}`;
export const segnaNonInElenco = (sessionId: string) => { try { localStorage.setItem(chiave(sessionId), "1"); } catch { /* memoria non disponibile */ } };
export const eraNonInElenco = (sessionId: string) => { try { return localStorage.getItem(chiave(sessionId)) === "1"; } catch { return false; } };
