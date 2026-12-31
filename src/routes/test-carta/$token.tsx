/* File: $token.tsx | Percorso: src/routes/test-carta/$token.tsx | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: pagina del telefono per fotografare il test su carta. */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { MAX_PAGINE } from "@/lib/test-carta";

export const Route = createFileRoute("/test-carta/$token")({ component: Pagina });

/** Riduce la foto a 1600 px di lato, JPEG. */
async function riduci(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k;
  c.height = img.height * k;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error())), "image/jpeg", 0.8));
}

function Pagina() {
  const { token } = Route.useParams();
  const [nome, setNome] = useState("");
  const [foto, setFoto] = useState<{ blob: Blob; url: string }[]>([]);
  const [messaggio, setMessaggio] = useState("");
  const [fine, setFine] = useState(false);
  const [invio, setInvio] = useState(false);

  useEffect(() => {
    void fetch(`/api/test-carta?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) setNome(d.nome);
        else setMessaggio(d.error);
      })
      .catch(() => setMessaggio("Connessione assente: ricarica la pagina."));
  }, [token]);

  const aggiungi = async (file: File | undefined) => {
    if (!file) return;
    try {
      const blob = await riduci(file);
      setFoto((f) => [...f, { blob, url: URL.createObjectURL(blob) }]);
    } catch {
      setMessaggio("Foto non leggibile: riprova.");
    }
  };
  const invia = async () => {
    setInvio(true);
    setMessaggio("");
    const form = new FormData();
    form.set("token", token);
    foto.forEach((f, i) => form.append("foto", f.blob, `${i + 1}.jpg`));
    try {
      const r = await fetch("/api/test-carta", { method: "POST", body: form });
      if (r.ok) setFine(true);
      else setMessaggio((await r.json()).error);
    } catch {
      setMessaggio("Invio non riuscito: riprova.");
    }
    setInvio(false);
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 bg-background p-5">
      <h1 className="text-xl font-bold">Foglio su carta</h1>
      {fine ? (
        <p className="font-semibold text-success">Foto inviate alla Regia.</p>
      ) : (
        <>
          {nome && <p className="font-semibold">{nome}</p>}
          {foto.map((f, i) => (
            <div key={f.url} className="space-y-1">
              <img src={f.url} alt={`Pagina ${i + 1}`} className="w-full rounded-lg" />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setFoto(foto.filter((x) => x !== f))}
              >
                Togli pagina {i + 1}
              </Button>
            </div>
          ))}
          {nome && foto.length < MAX_PAGINE && (
            <label className="block rounded-lg border p-4 text-center font-semibold">
              {foto.length ? "Altra foto" : "Fotografa la prima pagina"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  void aggiungi(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {foto.length > 0 && (
            <Button className="w-full" disabled={invio} onClick={() => void invia()}>
              {invio
                ? "Invio in corso…"
                : `Ho terminato: invia ${foto.length} ${foto.length === 1 ? "pagina" : "pagine"}`}
            </Button>
          )}
          {messaggio && (
            <p role="alert" className="text-destructive">
              {messaggio}
            </p>
          )}
        </>
      )}
    </main>
  );
}
