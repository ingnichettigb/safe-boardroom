/** Email con gli assenti: testo proposto (il formatore lo può cambiare) e controllo dei campi. */
import { z } from "zod";

export const DESTINATARIO = "ingnichettigb@gmail.com";
export const emailAssenti = z.object({
  sessionId: z.string().uuid(),
  to: z.string().trim().email().max(200),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(20000),
});

type Corso = { code: string; title: string | null; class_name: string | null };
type Nome = { last_name: string; first_name: string; class_name: string };

export function bozzaAssenti(s: Corso, assenti: readonly Nome[], data: Date) {
  const giorno = data.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const elenco = [...assenti]
    .sort((a, b) => a.last_name.localeCompare(b.last_name, "it") || a.first_name.localeCompare(b.first_name, "it"))
    .map((a, i) => `${i + 1}. ${a.last_name} ${a.first_name} (${a.class_name})`);
  const corso = [s.title, s.class_name, s.code].filter(Boolean).join(" - ");
  return {
    subject: `Assenti ${giorno} - ${corso}`,
    text: `Corso: ${corso}\nData: ${giorno}\nAssenti: ${assenti.length}\n\n${elenco.join("\n") || "Nessun assente."}\n`,
  };
}
