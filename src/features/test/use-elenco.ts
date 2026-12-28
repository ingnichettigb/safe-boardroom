/* File: use-elenco.ts | Percorso: src/features/test/use-elenco.ts | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: stessi numeri del Registro nella Regia del test. */
import { useQuery } from "@tanstack/react-query";
import { annoSessione } from "@/features/alunni/anagrafica";
import { leggiTutti } from "@/features/alunni/lettura/leggiTutti";
import { useCollegamenti } from "@/features/presenze/identita/collegamenti";
import { soloPresenti } from "@/features/presenze/stato/azioni";
import { useOccupants } from "@/features/presenze/use-presenze";
import { conAnagrafica } from "@/features/registro/controllo";
import { CORSI, oreSedute, type CorsoKind } from "@/features/registro/corsi";
import { useRegistro } from "@/features/registro/use-registro";
import { seduteDelCorso, useSeduteCollegate } from "@/features/registro/use-sedute";
import type { Session } from "@/lib/safeboard";
import type { Scheda } from "./db";
import { elencoTest, type Posto } from "./elenco";

export function useElenco(
  s: Session | null | undefined,
  owner: boolean,
  posti: readonly Posto[],
  schede: readonly Scheda[],
) {
  const multi = seduteDelCorso(s?.course_kind) > 1;
  const sedute = useSeduteCollegate(s);
  const collegate = !s ? [] : !multi ? [s] : (sedute.data ?? []);
  const [id1, id2, id3] = [0, 1, 2].map((i) => (owner ? collegate[i]?.id : undefined));
  const occ = [useOccupants(id1), useOccupants(id2), useOccupants(id3)].slice(0, collegate.length);
  const link = useCollegamenti([id1, id2, id3].filter((x): x is string => !!x));
  const prima = collegate.find((x) => !multi || (x.sitting ?? 1) === 1);
  const def = CORSI[(s?.course_kind ?? "base") as CorsoKind] ?? CORSI.base;
  const registro = useRegistro(
    owner ? prima?.id : undefined,
    collegate.map((x) => x.id),
    occ.map((o) =>
      soloPresenti(o.data ?? []).map((p) => ({ ...p, cf: link.mappa.get(p.id) ?? null })),
    ),
    def.sedute,
    def.ore,
    oreSedute(def.kind, prima?.planned_times ?? []),
  );
  const anno = s ? annoSessione(s.school_year, s.created_at) : undefined;
  const anagrafica = useQuery({
    queryKey: ["alunni-lista-test", anno],
    enabled: owner && !!anno,
    queryFn: () => leggiTutti(anno),
  });

  if (!s || !registro.pronto || anagrafica.isPending || occ.some((o) => o.isPending)) return null;
  const roster = anagrafica.data ?? [];
  const classe = s.class_name ?? "";
  const { righe } = registro.calcola([], roster, classe);
  const conCf = posti.map((p) => ({ ...p, cf: link.mappa.get(p.id) ?? null }));
  const ufficiali = conAnagrafica([], [conCf], roster, classe).presenze[0] as typeof conCf;
  return elencoTest(righe, ufficiali, schede);
}
