/* File: src/features/ingresso/ElencoCorsi.tsx | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: Regia, scelta del corso da associare */
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { etichettaCorso } from "@/features/registro/sedute";
import { classCourseLabel, type Session } from "@/lib/safeboard";

type Props = { code: string; open: boolean; onClose: () => void; onScelto: (code: string) => void };

export function ElencoCorsi({ code, open, onClose, onScelto }: Props) {
  const q = useQuery({
    queryKey: ["corsi-associabili", code],
    enabled: open,
    refetchOnMount: "always",
    queryFn: async () => {
      const u = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("sessions")
        .select("*")
        .eq("owner_id", u.data.user?.id ?? "")
        .is("deleted_at", null)
        .neq("code", code)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as unknown as Session[];
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Quale corso vuoi associare?</DialogTitle>
          <DialogDescription>Tocca il corso da unire a questo nel QR unico.</DialogDescription>
        </DialogHeader>
        {q.isLoading && <p>Carico i corsi…</p>}
        {q.isError && <p className="text-destructive">Elenco non disponibile.</p>}
        {q.data?.length === 0 && <p>Non ci sono altri corsi.</p>}
        {q.data?.map((s) => (
          <Button key={s.id} variant="outline" className="h-auto w-full flex-col items-start whitespace-normal py-3 text-left" onClick={() => onScelto(s.code)}>
            <span className="text-base font-bold">
              {s.code} · {etichettaCorso(s) || "Tipo di corso non indicato"}
            </span>
            <span className="text-sm text-muted-foreground">
              {[classCourseLabel(s), s.title ?? "Senza titolo", new Date(s.created_at).toLocaleDateString("it-IT")].filter(Boolean).join(" · ")}
            </span>
          </Button>
        ))}
      </DialogContent>
    </Dialog>
  );
}
