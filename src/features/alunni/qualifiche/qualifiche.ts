/** Qualifiche del personale: DOCENTE diventa DOC; DOC e ATA non si cancellano senza chiedere. */
export const normalizzaClasse = (c: string): string => {
  const k = c.trim().toLowerCase().replace(/\.$/, "");
  if (["doc", "docente", "docenti"].includes(k)) return "DOC";
  return ["ata", "aa", "cs", "at", "dsga"].includes(k) ? k.toUpperCase() : c.trim();
};
export const isPersonale = (c: string) => /^(DOC|ATA|AA|CS|AT|DSGA|[AB]\d{2,3})$/i.test(normalizzaClasse(c));
