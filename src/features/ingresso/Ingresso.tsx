/* File: src/features/ingresso/Ingresso.tsx | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: telefono, ingresso con QR unico */
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/Logo";
import { NOME_CORSO, type Kind } from "@/features/test/tipi";
import { leggi, scrivi } from "./memoria";

type Corso = { code: string; corso: Kind | null; trovato: boolean; banco: string | null };
const PAGINA = { p: "", t: "test", g: "gradimento" } as const;

export function Ingresso({ codes }: { codes: string }) {
  const [a = "", b = "", tipo = "t"] = codes.split("-");
  const poi = PAGINA[tipo as keyof typeof PAGINA] ?? "test";
  const chiave = `safeboard-ingresso-${a}-${b}`;
  const [last, setLast] = useState(() => leggi("safeboard-cognome"));
  const [first, setFirst] = useState(() => leggi("safeboard-nome"));
  const [salvato, setSalvato] = useState(() => leggi(chiave));
  const [scelta, setScelta] = useState<Corso[] | null>(null);
  const [errore, setErrore] = useState("");
  const [busy, setBusy] = useState(false);

  const chiedi = async () => {
    setBusy(true);
    setErrore("");
    const { data, error } = await (supabase as unknown as SupabaseClient).rpc("ingresso_doppio", { _a: a, _b: b, _last: last, _first: first });
    setBusy(false);
    const corsi = (data ?? []) as Corso[];
    if (error || corsi.length !== 2) {
      setErrore("Ingresso non riuscito: chiedi al docente.");
      return null;
    }
    return corsi;
  };
  const vai = (c: Corso) => {
    scrivi(chiave, c.code);
    // il banco si sceglie (o si conferma) nella pagina presenze, poi si prosegue
    scrivi(`safeboard-poi-${c.code}`, poi);
    scrivi(`safeboard-altro-${c.code}`, c.code === a ? b : a);
    scrivi(`safeboard-banco-${c.code}`, c.banco ?? "");
    window.location.assign(`/presenze/${c.code}`);
  };
  const avanti = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!last.trim() || !first.trim()) return setErrore("Scrivi cognome e nome.");
    scrivi("safeboard-cognome", last.trim().toUpperCase());
    scrivi("safeboard-nome", first.trim().toUpperCase());
    const corsi = await chiedi();
    if (!corsi) return;
    const miei = corsi.filter((c) => c.trovato);
    if (miei.length === 1) vai(miei[0]!);
    else setScelta(corsi);
  };
  const continua = async () => {
    const c = (await chiedi())?.find((x) => x.code === salvato);
    if (c) vai(c);
  };
  const cambia = () => {
    scrivi(chiave, "");
    setSalvato("");
    setScelta(null);
  };

  return (
    <main className="min-h-screen bg-background px-5 py-8">
      <div className="mx-auto max-w-md space-y-4">
        <Logo />
        {salvato ? (
          <>
            <p className="text-2xl font-bold">{last} {first}</p>
            <Button size="lg" className="h-14 w-full text-lg" disabled={busy} onClick={() => void continua()}>Continua</Button>
            <Button variant="outline" className="h-12 w-full" onClick={cambia}>Non sono io o non è il mio corso</Button>
          </>
        ) : scelta ? (
          <>
            <h1 className="text-2xl font-bold">Scegli il tuo corso</h1>
            {scelta.map((c) => (
              <Button key={c.code} size="lg" className="h-16 w-full whitespace-normal text-lg" onClick={() => vai(c)}>
                {c.corso ? NOME_CORSO[c.corso] : `Sessione ${c.code}`}
              </Button>
            ))}
            <p className="text-center text-lg font-semibold">Se non sei sicuro, chiedi al docente.</p>
            <Button variant="outline" className="h-12 w-full" onClick={cambia}>Correggi il nome</Button>
          </>
        ) : (
          <form onSubmit={(e) => void avanti(e)} className="space-y-3">
            <h1 className="text-2xl font-bold">Chi sei?</h1>
            <Input aria-label="Cognome" placeholder="COGNOME" autoComplete="family-name" maxLength={40} className="h-12 text-base uppercase" value={last} onChange={(e) => setLast(e.target.value)} />
            <Input aria-label="Nome" placeholder="NOME" autoComplete="given-name" maxLength={39} className="h-12 text-base uppercase" value={first} onChange={(e) => setFirst(e.target.value)} />
            <Button type="submit" size="lg" className="h-14 w-full text-lg" disabled={busy}>Avanti</Button>
          </form>
        )}
        {errore && <p role="alert" className="font-semibold text-destructive">{errore}</p>}
      </div>
    </main>
  );
}
