/**
 * File:        campi.tsx
 * Percorso:    src/features/registro/campi.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Campi modificabili a schermo che in stampa diventano testo semplice (Campo, Testo, Spunta).
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";

const CAMPO = "min-w-0 bg-transparent px-0.5 outline-none border-b border-dashed border-gray-300 focus:border-blue-600 print:border-transparent";

export function Campo({ value, onChange, label, className = "" }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} ${className}`} />;
}

/** Testo su più righe che cresce con il contenuto. */
export function Testo({ value, onChange, label, className = "", fisso = false }: { value: string; onChange: (v: string) => void; label: string; className?: string; fisso?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fisso) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, fisso]);
  return <textarea ref={ref} rows={1} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`block w-full resize-none overflow-hidden ${CAMPO} ${className}`} />;
}

export function Spunta({ checked, onChange, children, disabled = false, className = "" }: { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; disabled?: boolean; className?: string }) {
  return (
    <label className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 accent-cornice" />
      {children}
    </label>
  );
}
