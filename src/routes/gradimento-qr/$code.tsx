/**
 * File:        $code.tsx
 * Percorso:    src/routes/gradimento-qr/$code.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Rotta /gradimento-qr: schermata del QR code da proiettare sulla LIM.
 */
import { createFileRoute } from "@tanstack/react-router";
import { QrGradimento } from "@/features/gradimento/QrGradimento";

export const Route = createFileRoute("/gradimento-qr/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `QR Code gradimento ${params.code} — SafeBoard` },
      { name: "description", content: "Inquadra il QR code per compilare il test di gradimento del corso." },
      { property: "og:title", content: `QR Code gradimento ${params.code} — SafeBoard` },
      { property: "og:description", content: "Inquadra il QR code per compilare il test di gradimento del corso." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <QrGradimento code={code} />;
}
