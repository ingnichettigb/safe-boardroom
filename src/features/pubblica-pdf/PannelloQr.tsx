/**
 * File: PannelloQr.tsx
 * Percorso: src/features/pubblica-pdf/PannelloQr.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 01
 * Scopo: piccolo QR code in regia per collegare il telefono
 */
import { QRCodeSVG } from "qrcode.react";

export function PannelloQr({ codice }: { codice: string }) {
  const url = `${window.location.origin}/pubblica-pdf/telecomando#${codice}`;
  return (
    <div className="absolute right-3 top-3 z-10 rounded-lg bg-white p-3 text-center text-black shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
      <QRCodeSVG value={url} size={140} />
      <p className="mt-2 text-xs">Inquadra col telefono</p>
    </div>
  );
}
