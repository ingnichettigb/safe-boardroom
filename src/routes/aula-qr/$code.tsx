import { createFileRoute } from "@tanstack/react-router";
import { QrPresenze } from "@/features/presenze/QrPresenze";

export const Route = createFileRoute("/aula-qr/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `QR Code presenze ${params.code} — SafeBoard` },
      { name: "description", content: "Inquadra il QR code per registrare la tua presenza in aula." },
      { property: "og:title", content: `QR Code presenze ${params.code} — SafeBoard` },
      { property: "og:description", content: "Inquadra il QR code per registrare la tua presenza in aula." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <QrPresenze code={code} />;
}
