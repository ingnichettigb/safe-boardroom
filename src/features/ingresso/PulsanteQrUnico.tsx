/* File: src/features/ingresso/PulsanteQrUnico.tsx | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: Regia, associazione fra due corsi e QR unico */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link2, QrCode, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { NOME_CORSO, type Kind } from "@/features/test/tipi";
import { apriSuSecondoSchermo } from "@/lib/secondo-schermo";
import { ElencoCorsi } from "./ElencoCorsi";

const db = () => supabase as unknown as SupabaseClient;

export function PulsanteQrUnico({ code }: { code: string }) {
  const [scegli, setScegli] = useState(false);
  const q = useQuery({
    queryKey: ["associazione", code],
    refetchInterval: 5000,
    queryFn: async () => {
      const s = await db().from("sessions").select("id").eq("code", code).single();
      if (s.error) throw s.error;
      const id = s.data.id as string;
      const { data, error } = await db().rpc("link_get", { _session_id: id });
      if (error) throw error;
      return { id, altro: data as { code: string; corso: Kind | null } | null };
    },
  });
  if (!q.data) return q.isError ? <span className="text-sm text-destructive">Associazione: esegui docs/sql/ingresso.sql</span> : null;
  const { id, altro } = q.data;

  const associa = async (scelto: string) => {
    const { error } = await db().rpc("link_set", { _session_id: id, _code: scelto });
    if (error)
      toast.error(error.message.includes("ALREADY_LINKED") ? "Uno dei due corsi è già associato: rimuovi prima l'associazione." : "Associazione non riuscita.");
    else setScegli(false);
    await q.refetch();
  };
  const rimuovi = async () => {
    if (!window.confirm("Rimuovere l'associazione? Presenze, test e gradimenti già inviati restano nel loro corso.")) return;
    const { error } = await db().rpc("link_remove", { _session_id: id });
    if (error) toast.error("Rimozione non riuscita");
    await q.refetch();
  };
  const proietta = (tipo: string) => {
    if (!apriSuSecondoSchermo(`/ingresso-qr/${code}-${altro!.code}-${tipo}`, `safeboard-qr-unico-${code}`))
      toast.error("Consenti i popup per questo sito.");
  };

  if (!altro)
    return (
      <>
        <Button variant="outline" onClick={() => setScegli(true)}>
          <Link2 className="h-4 w-4" /> Associa altro corso
        </Button>
        <ElencoCorsi code={code} open={scegli} onClose={() => setScegli(false)} onScelto={(c) => void associa(c)} />
      </>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary p-2">
      <span className="text-sm font-semibold">
        Associato con {altro.corso ? NOME_CORSO[altro.corso] : "sessione"} · {altro.code}
      </span>
      {([["p", "QR presenze"], ["t", "QR test"], ["g", "QR gradimento"]] as const).map(([tipo, nome]) => (
        <Button key={tipo} variant="outline" onClick={() => proietta(tipo)}>
          <QrCode className="h-4 w-4" /> {nome} comune
        </Button>
      ))}
      <Button variant="ghost" onClick={() => void rimuovi()}>
        <Unlink className="h-4 w-4" /> Rimuovi
      </Button>
    </div>
  );
}
