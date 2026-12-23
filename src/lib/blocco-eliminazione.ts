/** Una prima seduta non si può eliminare finché esistono le sedute collegate: qui si dice cosa fare. */
type Seduta = { id: string; code: string; first_session_id?: string | null; sitting?: number | null; deleted_at?: string | null };

export function passiPrimaDiEliminare(s: Pick<Seduta, "id">, tutte: readonly Seduta[]): string[] {
  return tutte
    .filter((x) => x.first_session_id === s.id)
    .sort((a, b) => (a.sitting ?? 0) - (b.sitting ?? 0))
    .map((x) => {
      const nome = `Seduta ${x.sitting} (codice ${x.code})`;
      return x.deleted_at
        ? `${nome}: è nel Cestino, premi "Elimina definitivamente".`
        : `${nome}: premi "Cancella sessione", poi nel Cestino "Elimina definitivamente".`;
    });
}
