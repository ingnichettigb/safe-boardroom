/**
 * File: telecomando.tsx
 * Percorso: src/routes/pubblica-pdf/telecomando.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 01
 * Scopo: pagina del telecomando, monta il modulo
 */
import { createFileRoute } from "@tanstack/react-router";
import { TelecomandoPdf } from "@/features/pubblica-pdf/TelecomandoPdf";

export const Route = createFileRoute("/pubblica-pdf/telecomando")({
  ssr: false,
  head: () => ({ meta: [{ title: "Telecomando — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: TelecomandoPdf,
});
