import { toast } from "sonner";
import { segnaAssente } from "@/features/partecipanti/dati/db";

/** Salva o annulla un'assenza segnata a mano. */
export async function salvaAssenza(sessionId: string, cf: string, assente: boolean) {
  try {
    await segnaAssente(sessionId, cf, assente);
    toast.success(assente ? "Assenza segnata" : "Assenza annullata");
  } catch {
    toast.error("Assenza non salvata: controlla di aver eseguito partecipanti_assente.sql.");
  }
}
