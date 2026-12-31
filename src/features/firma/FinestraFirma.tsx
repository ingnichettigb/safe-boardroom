/* ==========================================================================
 * Titolo:         FinestraFirma.tsx
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/features/firma/FinestraFirma.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Scelta: firma salvata, QR per il telefono o stampa senza firma.
 * ========================================================================== */

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  applicaFirmaSalvata,
  creaQrFirma,
  leggiFirmaCorso,
  leggiFirmaSalvata,
  qrUsato,
} from "./db";

const OGNI_MS = 2000;
const DURATA_MS = 15 * 60 * 1000;

type Props = {
  sessionId: string;
  aperta: boolean;
  /** Vero se la finestra è nata da una richiesta di stampa. */
  perStampa: boolean;
  onFirmata: (firma: string) => void;
  onSenzaFirma: () => void;
  onChiudi: () => void;
};

export function FinestraFirma(props: Props) {
  return (
    <Dialog open={props.aperta} onOpenChange={(v) => !v && props.onChiudi()}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-auto print:hidden">
        <DialogHeader>
          <DialogTitle>Firma del formatore</DialogTitle>
          <DialogDescription>
            La firma resta legata a questo corso e compare in copertina, Verbali e Attestati.
          </DialogDescription>
        </DialogHeader>
        {props.aperta && <Contenuto {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function Contenuto({ sessionId, perStampa, onFirmata, onSenzaFirma }: Props) {
  const [salvata, setSalvata] = useState<string | null>();
  const [qr, setQr] = useState<{ codice: string; id: string; fine: number } | null>(null);
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState("");

  // La funzione cambia a ogni disegno: il controllo del QR non deve ripartire ogni volta.
  const firmata = useRef(onFirmata);
  firmata.current = onFirmata;

  useEffect(() => {
    void leggiFirmaSalvata()
      .then(setSalvata)
      .catch(() => {
        setSalvata(null);
        setErrore("Firma non disponibile: controlla di aver eseguito firma_formatore.sql.");
      });
  }, []);

  useEffect(() => {
    if (!qr) return;
    let chiuso = false;
    const giro = setInterval(() => {
      if (Date.now() > qr.fine) {
        setQr(null);
        setErrore("QR scaduto: creane uno nuovo.");
        return;
      }
      void qrUsato(qr.id)
        .then(async (usato) => {
          if (!usato || chiuso) return;
          const firma = await leggiFirmaCorso(sessionId);
          if (firma && !chiuso) {
            chiuso = true;
            firmata.current(firma);
          }
        })
        .catch(() => undefined);
    }, OGNI_MS);
    return () => {
      chiuso = true;
      clearInterval(giro);
    };
  }, [qr, sessionId]);

  const esegui = async (azione: () => Promise<void>, messaggio: string) => {
    setOccupato(true);
    setErrore("");
    try {
      await azione();
    } catch {
      setErrore(messaggio);
    } finally {
      setOccupato(false);
    }
  };

  return (
    <div className="space-y-4">
      {salvata ? (
        <div className="space-y-2 rounded-md border p-3">
          <img src={salvata} alt="Firma salvata" className="mx-auto h-20 rounded bg-white p-1" />
          <Button
            className="w-full"
            disabled={occupato}
            onClick={() =>
              void esegui(async () => {
                await applicaFirmaSalvata(sessionId);
                onFirmata(salvata);
              }, "Firma non applicata: riprova.")
            }
          >
            Applica la mia firma salvata
          </Button>
        </div>
      ) : (
        salvata === null && (
          <p className="text-sm text-muted-foreground">
            Non hai ancora una firma in memoria: firma dal cellulare e lascia la spunta di
            salvataggio.
          </p>
        )
      )}
      {qr ? (
        <div className="space-y-2 text-center">
          <div className="mx-auto w-fit rounded bg-white p-3">
            <QRCodeSVG value={`${window.location.origin}/firma-qr/${qr.codice}`} size={220} />
          </div>
          <p role="status" className="text-sm">
            Inquadra con il telefono e firma. Vale 15 minuti, una sola volta. In attesa…
          </p>
        </div>
      ) : (
        <Button
          variant="outline"
          className="w-full"
          disabled={occupato}
          onClick={() =>
            void esegui(async () => {
              const nuovo = await creaQrFirma(sessionId);
              setQr({ ...nuovo, fine: Date.now() + DURATA_MS });
            }, "QR non creato: riprova.")
          }
        >
          Firma dal cellulare (QR)
        </Button>
      )}
      {errore && (
        <p role="alert" className="text-sm text-destructive">
          {errore}
        </p>
      )}
      {perStampa && (
        <Button variant="ghost" className="w-full" onClick={onSenzaFirma}>
          Stampa senza firma
        </Button>
      )}
    </div>
  );
}
