import { createFileRoute } from "@tanstack/react-router";
import { QrTest } from "@/features/test/QrTest";

export const Route = createFileRoute("/test-qr/$code")({
  head: () => ({ meta: [{ title: "QR del test — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <QrTest code={code} />;
}
