import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/post-speech")({
  server: { handlers: { POST: async ({ request }) => {
    const { postSpeech } = await import("@/lib/post-speech.server");
    return postSpeech(request);
  } } },
});
