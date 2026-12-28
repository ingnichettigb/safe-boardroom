/* File: Foto.tsx | Percorso: src/features/test/Foto.tsx | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: foto del test su carta, con cambio pagina e zoom. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFoto } from "./carta";

export function Foto({ paths }: { paths: readonly string[] }) {
  const foto = useFoto(paths);
  const [pagina, setPagina] = useState(0);
  const [zoom, setZoom] = useState(false);
  if (foto.isError)
    return (
      <p role="alert" className="text-destructive">
        Foto non disponibili.
      </p>
    );
  if (!foto.data) return <p className="text-sm">Caricamento foto…</p>;
  const n = Math.min(pagina, foto.data.length - 1);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {foto.data.map((_, i) => (
          <Button
            key={i}
            size="sm"
            variant={i === n ? "default" : "outline"}
            onClick={() => setPagina(i)}
          >
            Pagina {i + 1}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => setZoom(!zoom)}>
          {zoom ? "Riduci" : "Ingrandisci"}
        </Button>
      </div>
      <div className="max-h-[65vh] overflow-auto rounded-lg border">
        <img
          src={foto.data[n] ?? undefined}
          alt={`Pagina ${n + 1} del test`}
          className={zoom ? "w-[200%] max-w-none" : "w-full"}
        />
      </div>
    </div>
  );
}
