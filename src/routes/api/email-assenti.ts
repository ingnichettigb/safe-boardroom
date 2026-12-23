import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/email-assenti")({
  server: { handlers: { POST: async ({ request }) => {
    const { inviaEmailAssenti } = await import("@/lib/email-assenti.server");
    return inviaEmailAssenti(request);
  } } },
});
