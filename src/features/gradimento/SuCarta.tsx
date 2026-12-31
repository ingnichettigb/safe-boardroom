/* File: src/features/gradimento/SuCarta.tsx | Foglio su carta: foto dal telefono e inserimento a mano. */
import { useState } from "react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { nuovoCarico, useCarichi } from "@/features/test/carta";
import { Foto } from "@/features/test/Foto";
import type { Foglio } from "./domande";

const db = () => supabase as unknown as SupabaseClient;
type Persona = { participant_token: string; student_name: string };
type Props = { sessionId: string; mancano: Persona[]; foglio: Foglio; onFatto: () => void };

export function SuCarta({ sessionId, mancano, foglio, onFatto }: Props) {
  const carichi = useCarichi(sessionId);
  const tutti = carichi.data ?? [];
  const [aperto, setAperto] = useState(false);
  const [chi, setChi] = useState<Persona | null>(null);
  const [voti, setVoti] = useState<number[]>([]);
  const [perche, setPerche] = useState<Record<string, string>>({});
  const [finale, setFinale] = useState("non_rilevata");
  const [invio, setInvio] = useState(false);

  const suoi = tutti.filter((c) => c.kind === "gradimento" && c.participant_token === chi?.participant_token);
  const foto = suoi.find((c) => c.status === "pronto");
  const attesa = suoi.find((c) => c.status === "in_attesa" && Date.parse(c.expires_at) > Date.now());
  const completo = foglio.domande.every((_, i) => voti[i]);

  const apri = (p: Persona) => { setChi(p); setVoti([]); setPerche({}); setFinale("non_rilevata"); };
  const qr = async () => {
    try {
      await nuovoCarico(tutti, sessionId, chi!.participant_token, chi!.student_name, "gradimento");
      await carichi.refetch();
    } catch {
      toast.error("QR non creato: hai eseguito test_cartaceo_foto.sql?");
    }
  };
  const salva = async () => {
    setInvio(true);
    const reasons = Object.fromEntries(Object.entries(perche).filter(([n, t]) => t.trim() && voti[Number(n) - 1]! <= 2));
    const { data, error } = await db().rpc("import_satisfaction", {
      _session_id: sessionId,
      _rows: [{ name: chi!.student_name, answers: voti, reasons, final: finale }],
    });
    setInvio(false);
    if (error) return void toast.error("Non salvato: hai eseguito gradimento_importa.sql?");
    if (!data) return void toast.error("Scheda non salvata: risulta già presente.");
    if (foto) await db().from("paper_test_uploads").update({ status: "archiviato" }).eq("id", foto.id);
    setChi(null);
    onFatto();
  };

  return (
    <>
      <Button variant="outline" onClick={() => setAperto(true)}>Foglio su carta</Button>
      <Dialog open={aperto} onOpenChange={(o) => { setAperto(o); if (!o) setChi(null); }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>{chi?.student_name ?? "Chi ha compilato su carta?"}</DialogTitle></DialogHeader>
          {!chi ? (
            mancano.length ? mancano.map((p) => (
              <Button key={p.participant_token} variant="outline" className="justify-start" onClick={() => apri(p)}>
                {p.student_name}
                {tutti.some((c) => c.kind === "gradimento" && c.status === "pronto" && c.participant_token === p.participant_token) && " · foto arrivata"}
              </Button>
            )) : <p>Nessun presente senza scheda.</p>
          ) : (
            <div className="space-y-3 text-sm">
              <Button variant="ghost" size="sm" onClick={() => setChi(null)}>← Elenco</Button>
              {foto ? <Foto paths={foto.pages_paths} /> : attesa ? (
                <div className="mx-auto w-fit rounded-xl bg-paper p-4">
                  <QRCodeSVG value={`${window.location.origin}/test-carta/${attesa.token}`} size={220} />
                </div>
              ) : (
                <Button variant="secondary" onClick={() => void qr()}>QR per fotografare il foglio</Button>
              )}
              {foglio.domande.map((d, i) => (
                <div key={i} className="border-b pb-2">
                  <p>{i + 1}. {d.titolo}</p>
                  <div className="flex gap-2">
                    {[4, 3, 2, 1].map((v, k) => (
                      <Button key={v} size="sm" variant={voti[i] === v ? "default" : "outline"}
                        onClick={() => setVoti((x) => Object.assign([...x], { [i]: v }))}>{"ABCD"[k]} = {v}</Button>
                    ))}
                  </div>
                  {voti[i]! <= 2 && (
                    <Input className="mt-1" maxLength={500} placeholder="Perché? (se scritto sul foglio)" value={perche[i + 1] ?? ""}
                      onChange={(e) => setPerche({ ...perche, [i + 1]: e.target.value })} />
                  )}
                </div>
              ))}
              <label className="block">{foglio.finale}
                <select className="ml-2 rounded-md border bg-card p-1" value={finale} onChange={(e) => setFinale(e.target.value)}>
                  <option value="non_rilevata">Non rilevata</option>
                  {(["si", "no", "nessuna"] as const).map((v) => <option key={v} value={v}>{foglio.risposte[v]}</option>)}
                </select>
              </label>
              <Button disabled={invio || !completo} onClick={() => void salva()}>Salva scheda</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
