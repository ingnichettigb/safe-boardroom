/* ==========================================================================
 * Titolo:         SegnalaErrore.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/identita/SegnalaErrore.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: l'alunno segnala un errore nel proprio nome.
 * ========================================================================== */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

type Nome = { last_name: string; first_name: string; status: "attesa" | "accettata" | "rifiutata" | null };

export function SegnalaErrore({ sessionId, token }: { sessionId: string; token: string }) {
  const [aperto, setAperto] = useState(false);
  const [f, setF] = useState({ last: "", first: "" });
  const [messaggio, setMessaggio] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["presenze-mio-nome", sessionId, token],
    refetchInterval: 5000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_presence_name", { _session_id: sessionId, _participant_token: token });
      if (error) throw error;
      return data as Nome | null;
    },
  });
  const nome = q.data;
  if (!nome) return null;

  const invia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.last.trim() || !f.first.trim()) return setMessaggio("Scrivi cognome e nome.");
    setBusy(true);
    const { error } = await supabase.rpc("request_name_correction", { _session_id: sessionId, _participant_token: token, _last: f.last, _first: f.first });
    setBusy(false);
    if (error) return setMessaggio("Invio non riuscito: avvisa il formatore.");
    setAperto(false);
    setMessaggio("");
    void q.refetch();
  };

  return (
    <div className="mt-6 space-y-3 text-center">
      <p>Sei in elenco come <b>{nome.last_name} {nome.first_name}</b></p>
      {nome.status === "attesa" && <p role="status" className="font-semibold">Correzione inviata: decide il formatore.</p>}
      {nome.status === "rifiutata" && <p role="status" className="text-sm">Correzione non accettata: resta il nome in elenco.</p>}
      {nome.status === "accettata" && <p role="status" className="text-sm">Correzione accettata.</p>}
      {!aperto && nome.status !== "attesa" && (
        <Button variant="outline" onClick={() => { setF({ last: nome.last_name, first: nome.first_name }); setAperto(true); }}>Segnala errore</Button>
      )}
      {aperto && (
        <form onSubmit={(e) => void invia(e)} className="space-y-3 text-left">
          <label className="block text-sm font-medium">Cognome corretto
            <Input className="mt-1 h-12 text-base uppercase" maxLength={80} value={f.last} onChange={(e) => setF((x) => ({ ...x, last: e.target.value }))} />
          </label>
          <label className="block text-sm font-medium">Nome corretto
            <Input className="mt-1 h-12 text-base uppercase" maxLength={80} value={f.first} onChange={(e) => setF((x) => ({ ...x, first: e.target.value }))} />
          </label>
          {messaggio && <p role="alert" className="font-semibold text-destructive">{messaggio}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>Invia la correzione</Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setAperto(false)}>Annulla</Button>
        </form>
      )}
    </div>
  );
}
