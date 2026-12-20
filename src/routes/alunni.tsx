import { createFileRoute } from "@tanstack/react-router";
import { AlunniPage } from "@/features/alunni/AlunniPage";

export const Route = createFileRoute("/alunni")({
  head: () => ({
    meta: [
      { title: "Alunni e classi — SafeBoard" },
      { name: "description", content: "Anagrafica alunni per anno scolastico, riservata al formatore." },
      { property: "og:title", content: "Alunni e classi — SafeBoard" },
      { property: "og:description", content: "Anagrafica alunni per anno scolastico, riservata al formatore." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AlunniPage,
});
