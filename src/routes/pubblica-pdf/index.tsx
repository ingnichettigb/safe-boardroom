/**
 * File: index.tsx
 * Percorso: src/routes/pubblica-pdf/index.tsx
 * Ultima modifica: 2026-12-21
 * Revisione: 01
 * Scopo: pagina di regia, monta il modulo
 */
import { createFileRoute } from "@tanstack/react-router";
import { RegiaPdf } from "@/features/pubblica-pdf/RegiaPdf";

export const Route = createFileRoute("/pubblica-pdf/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Pubblica PDF — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: RegiaPdf,
});
