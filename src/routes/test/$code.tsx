import { createFileRoute } from "@tanstack/react-router";
import { StudenteTest } from "@/features/test/StudenteTest";

export const Route = createFileRoute("/test/$code")({
  head: () => ({ meta: [{ title: "Test del corso — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <StudenteTest code={code} />;
}
