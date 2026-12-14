import { createClient } from "@supabase/supabase-js";
import { generateSpeech, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { speechAccess, speechText } from "./post-speech";

const input = z.object({ postId: z.string().uuid() });
const model = "elevenlabs/eleven_v3";
const voice = "8dEUmyPMdDdK91vboYih"; // Sawyer — Midnight Storyteller
const bucket = "post-speech";
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function postSpeech(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? 0) > 1024) return reply({ error: "Richiesta non valida" }, 413);
  const raw = await request.text();
  if (raw.length > 1024) return reply({ error: "Richiesta non valida" }, 413);
  let postId: string;
  try { postId = input.parse(JSON.parse(raw)).postId; }
  catch { return reply({ error: "Richiesta non valida" }, 400); }
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return reply({ error: "Lettura non disponibile" }, 503);
  const auth = request.headers.get("authorization");
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (target, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      if (auth) headers.set("Authorization", auth);
      headers.set("apikey", key);
      return fetch(target, { ...init, headers });
    } },
  });
  let userId: string | undefined;
  if (auth) {
    if (!auth.startsWith("Bearer ")) return reply({ error: "Accesso non valido" }, 401);
    const { data, error } = await client.auth.getClaims(auth.slice(7));
    if (error || !data?.claims.sub) return reply({ error: "Accedi nuovamente" }, 401);
    userId = data.claims.sub;
  }
  // RLS is evaluated before touching private cache or invoking the model.
  const { data: post } = await client.from("posts").select("id,session_id,title,subtitle,description,status").eq("id", postId).maybeSingle();
  if (!post) return reply({ error: "Post non disponibile" }, 404);
  const { data: session } = await client.from("sessions").select("owner_id,projector_speech_visible").eq("id", post.session_id).maybeSingle();
  if (!session) return reply({ error: "Sessione non disponibile" }, 404);
  const owner = userId === session.owner_id;
  if (speechAccess(owner, post.status === "approved", session.projector_speech_visible, null) === "denied") return reply({ error: "Lettura non consentita" }, 403);
  const text = speechText(post);
  if (text.length > 4000) return reply({ mode: "standard" });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([post.id, model, voice, text])));
  const cacheKey = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
  const { data: cached, error: cacheError } = await admin.from("post_speech_audio").select("state,object_path").eq("cache_key", cacheKey).maybeSingle();
  if (cacheError) return reply({ mode: "standard" });
  const access = speechAccess(owner, post.status === "approved", session.projector_speech_visible, cached?.state ?? null);
  const signed = async (path: string) => {
    const { data, error } = await admin.storage.from(bucket).createSignedUrl(path, 600);
    if (error || !data) return reply({ mode: "standard" });
    const publicBase = process.env["VITE_SUPABASE_URL"] ?? url;
    return reply({ mode: "natural", url: data.signedUrl.replace(url, publicBase) });
  };
  if (access === "replay" && cached?.object_path) return signed(cached.object_path);
  if (access === "pending") return reply({ mode: "pending" }, 202);
  if (access !== "generate") return reply({ mode: "standard" });
  // Unique insert is an atomic lease: concurrent clicks cannot generate twice.
  const { error: leaseError } = await admin.from("post_speech_audio").insert({ cache_key: cacheKey, post_id: post.id });
  if (leaseError) return leaseError.code === "23505" ? reply({ mode: "pending" }, 202) : reply({ mode: "standard" });
  try {
    const result = await generateSpeech({ model: "elevenlabs/eleven_v3", text, voice_id: voice, language_code: "it", output_format: "mp3_44100_128", voice_settings: { stability: 0.5, speed: 0.95 } });
    const audio = await result.blob();
    if (audio.size === 0 || audio.size > 5 * 1024 * 1024) throw new Error("Invalid speech size");
    const path = `${post.id}/${cacheKey}.mp3`;
    const { error: uploadError } = await admin.storage.from(bucket).upload(path, audio, { contentType: "audio/mpeg", upsert: false });
    if (uploadError) throw uploadError;
    const { error: saveError } = await admin.from("post_speech_audio").update({ state: "ready", object_path: path }).eq("cache_key", cacheKey);
    if (saveError) throw saveError;
    return signed(path);
  } catch (error) {
    // Never automatically regenerate an ambiguous/billed failure.
    console.error("Post speech failed", error instanceof GatewayError ? { code: error.code, ids: error.ids } : "Audio storage or generation failed");
    await admin.from("post_speech_audio").update({ state: "failed" }).eq("cache_key", cacheKey);
    return reply({ mode: "standard" });
  }
}
