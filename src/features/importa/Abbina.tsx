/* File: src/features/importa/Abbina.tsx | Due elenchi: clic sull'email, poi sul nome. */
import { useState } from "react";
import { Button } from "@/components/ui/button";

type Props = { voci: string[]; nomi: string[]; coppie: (string | null)[]; onChange: (c: (string | null)[]) => void };

export function Abbina({ voci, nomi, coppie, onChange }: Props) {
  const [voce, setVoce] = useState<number | null>(null);
  const liberi = nomi.filter((n) => !coppie.includes(n));
  const metti = (i: number, nome: string | null) => {
    onChange(coppie.map((c, k) => (k === i ? nome : c)));
    setVoce(null);
  };
  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <div className="max-h-60 space-y-1 overflow-y-auto">
          <p className="font-semibold">Da associare</p>
          {voci.map((v, i) => !coppie[i] && (
            <Button key={i} size="sm" variant={voce === i ? "default" : "outline"} className="w-full justify-start" onClick={() => setVoce(i)}>{v}</Button>
          ))}
        </div>
        <div className="max-h-60 space-y-1 overflow-y-auto">
          <p className="font-semibold">Nomi</p>
          {liberi.map((n) => (
            <Button key={n} size="sm" variant="outline" className="w-full justify-start" disabled={voce === null} onClick={() => metti(voce!, n)}>{n}</Button>
          ))}
        </div>
      </div>
      <ul className="max-h-40 overflow-y-auto">
        {voci.map((v, i) => coppie[i] && (
          <li key={i} className="flex items-center justify-between gap-2">
            <span>{v} → <b>{coppie[i]}</b></span>
            <Button size="sm" variant="ghost" onClick={() => metti(i, null)}>Sciogli</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
