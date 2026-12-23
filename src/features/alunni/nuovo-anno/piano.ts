/** Decide chi eliminare e chi portare nel nuovo anno (DOC e ATA tenuti). Non tocca gli anni successivi. */
import type { Tables } from "@/integrations/supabase/types";
import { isPersonale } from "../qualifiche/qualifiche";

export function piano(attuali: readonly Tables<"students">[], anno: string, nelFile: ReadonlySet<string>, tieniPersonale: boolean) {
  const elimina: Tables<"students">[] = [];
  const sposta: Tables<"students">[] = [];
  const presenti = new Set([...nelFile, ...attuali.filter((a) => a.school_year === anno).map((a) => a.fiscal_code)]);
  for (const a of [...attuali].sort((x, y) => y.school_year.localeCompare(x.school_year))) {
    if (a.school_year > anno) continue;
    const staff = isPersonale(a.class_name);
    if (a.school_year === anno) {
      if (!nelFile.has(a.fiscal_code) && !(staff && tieniPersonale)) elimina.push(a);
    } else if (staff && tieniPersonale && !presenti.has(a.fiscal_code)) {
      sposta.push(a);
      presenti.add(a.fiscal_code);
    } else elimina.push(a);
  }
  return { elimina, sposta };
}
