/**
 * File: alunni.tsx
 * Percorso: src/routes/pubblica-pdf/alunni.tsx
 * Ultima modifica: 2026-12-21
 * Revisione: 01
 * Scopo: pagina dello schermo alunni, monta il modulo
 */
import { createFileRoute } from "@tanstack/react-router";
import { SchermoAlunni } from "@/features/pubblica-pdf/SchermoAlunni";

export const Route = createFileRoute("/pubblica-pdf/alunni")({
  ssr: false,
  head: () => ({ meta: [{ title: "Documento — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: SchermoAlunni,
});
