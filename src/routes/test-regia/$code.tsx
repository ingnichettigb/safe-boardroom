import { createFileRoute } from "@tanstack/react-router";
import { RegiaTest } from "@/features/test/RegiaTest";

export const Route = createFileRoute("/test-regia/$code")({
  head: () => ({ meta: [{ title: "Test in Regia — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <RegiaTest code={code} />;
}
