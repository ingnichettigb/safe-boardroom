import { afterEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";

const mocks = vi.hoisted(() => ({
  generateSpeech: vi.fn(),
  insert: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("@lovable.dev/ai-gateway", () => ({
  generateSpeech: mocks.generateSpeech,
  GatewayError: class extends Error {},
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "owner" } } }) },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === "posts"
        ? { id: "00000000-0000-4000-8000-000000000001", session_id: "session", title: "Sicurezza", subtitle: "In aula", description: "Collaboriamo insieme.", status: "approved" }
        : { owner_id: "owner", projector_speech_visible: true } }) }) }),
    }),
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
      insert: mocks.insert,
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
    storage: { from: () => ({ upload: mocks.upload, createSignedUrl: async () => ({ data: { signedUrl: "https://audio.example/sawyer.mp3" } }) }) },
  },
}));

import { postSpeech } from "@/lib/post-speech.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("Configured natural voice", () => {
  it("generates Sawyer in Italian and separates its cache from the previous voice", async () => {
    vi.stubGlobal("crypto", webcrypto);
    vi.stubEnv("SUPABASE_URL", "https://cloud.example");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-publishable");
    mocks.insert.mockResolvedValue({ error: null });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.generateSpeech.mockResolvedValue({ blob: async () => new Blob(["mock audio"], { type: "audio/mpeg" }) });
    const postId = "00000000-0000-4000-8000-000000000001";
    const response = await postSpeech(new Request("https://app.example/api/post-speech", {
      method: "POST", headers: { authorization: "Bearer test-owner" }, body: JSON.stringify({ postId }),
    }));
    expect(await response.json()).toEqual({ mode: "natural", url: "https://audio.example/sawyer.mp3" });
    expect(mocks.generateSpeech).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      model: "elevenlabs/eleven_v3", voice_id: "8dEUmyPMdDdK91vboYih", language_code: "it",
    }));
    const text = "Sicurezza. In aula. Collaboriamo insieme.";
    const hash = async (voice: string) => Buffer.from(await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([postId, "elevenlabs/eleven_v3", voice, text])))).toString("hex");
    expect(mocks.insert).toHaveBeenCalledWith({ post_id: postId, cache_key: await hash("8dEUmyPMdDdK91vboYih") });
    expect(mocks.insert).not.toHaveBeenCalledWith({ post_id: postId, cache_key: await hash("hpp4J3VqNfWAUOO0d1Us") });
  });
});