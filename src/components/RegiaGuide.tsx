import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function K({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-secondary px-1.5 py-0.5 font-mono text-xs font-semibold">{children}</kbd>;
}

export function RegiaGuide() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Guida doppio schermo"><Info className="h-5 w-5" /></Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Guida rapida: Regia sul PC e Proiettore sulla LIM</DialogTitle></DialogHeader>
        <div className="space-y-5 text-sm leading-relaxed">
          <section>
            <h3 className="font-semibold">1. Estendi lo schermo</h3>
            <p>Premi <K>Windows</K> + <K>P</K> e scegli <strong>Estendi</strong> (non Duplica): portatile e LIM diventano due schermi indipendenti.</p>
          </section>
          <section>
            <h3 className="font-semibold">2. Apri e sposta la finestra per la LIM</h3>
            <p>Clicca <strong>Proietta su LIM (Nuova Finestra)</strong>. Con quella finestra attiva premi <K>Windows</K> + <K>Shift</K> + <K>→</K> (oppure <K>←</K>): salta subito sulla LIM.</p>
          </section>
          <section>
            <h3 className="font-semibold">3. Tutto schermo sulla LIM</h3>
            <p>Clicca sulla LIM e premi <K>F11</K> per nascondere barre e schede.</p>
          </section>
          <section>
            <h3 className="font-semibold">4. Controlla senza girarti</h3>
            <p>La colonna <strong>Pubblicati sul Proiettore</strong> mostra già i post approvati. Per una copia identica della LIM clicca <strong>Vedi Proiettore in Scheda</strong>: si apre tra le schede del portatile e si aggiorna in tempo reale.</p>
          </section>
          <section>
            <h3 className="font-semibold">5. A fine lezione: torna a Duplica</h3>
            <p>Chiudi la finestra del proiettore, premi di nuovo <K>Windows</K> + <K>P</K> e scegli <strong>Duplica</strong>: il portatile torna a mostrare tutto su un solo schermo. A questo punto puoi scollegare il cavo HDMI in sicurezza.</p>
          </section>
          <section className="rounded-md border bg-secondary/40 p-3">
            <h3 className="font-semibold">Problemi rapidi</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li><strong>L'audio di Leggi esce dal PC:</strong> clicca l'altoparlante in basso a destra di Windows e scegli l'uscita <strong>HDMI/LIM</strong>.</li>
              <li><strong>Il mouse non passa sull'altro schermo:</strong> in <strong>Impostazioni → Schermo</strong> trascina il riquadro 2 nella posizione reale della LIM.</li>
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
