"use server";

import { createClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { requestLyrics, type LyricsInput } from "@/lib/groq";
import { genres, languages, moods } from "@/lib/studio";
import { getViewer } from "@/lib/supabase/server";

type Result = { output: string } | { error: string; retrySame?: boolean };

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uncertain = {
  error: "We couldn't confirm the result. Retry this request to recover any saved lyrics.",
  retrySame: true,
};

export async function generateLyrics(requestId: string, draft: LyricsInput, viewerId: string): Promise<Result> {
  if (typeof requestId !== "string" || !requestIdPattern.test(requestId) ||
      typeof draft?.idea !== "string" || !draft.idea.trim() || draft.idea.length > 500 ||
      draft.idea.includes("\0") || !genres.includes(draft.genre) ||
      !moods.includes(draft.mood) || !languages.includes(draft.language)) {
    return { error: "Enter a song idea and choose a genre, mood and language." };
  }

  const { user } = await getViewer();
  if (!user?.email || user.id !== viewerId) {
    return { error: "Your session changed. Reload the page and sign in again." };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";
  if (!url || !secret?.startsWith("sb_secret_") || !apiKey || model !== "openai/gpt-oss-120b") {
    console.error("Lyrics generation is missing a server key or has an unsupported model.");
    return { error: "Lyrics generation is unavailable. Please try again later." };
  }

  // Never pass browser cookies to the privileged client.
  const db = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const inputs = {
    idea: draft.idea.trim(), genre: draft.genre, mood: draft.mood, language: draft.language,
  };
  const params = { p_user_id: user.id, p_request_id: requestId, p_inputs: inputs };
  const started = Date.now();
  function log(state: string, code?: number | string) {
    console.info("lyrics", { requestId, state, code, ms: Date.now() - started });
  }

  try {
    const { data: job, error } = await db.rpc("start_generation", { ...params, p_kind: "lyrics" });
    if (error || !job?.status) {
      log("admission_error", error?.code);
      return uncertain;
    }
    log(job.status);
    switch (job.status) {
      case "saved":
        refresh();
        return { output: job.output };
      case "insufficient":
        refresh();
        return { error: "You need 5 credits to generate lyrics." };
      case "busy":
        return { error: "A generation is already running. Wait for it to finish." };
      case "pending":
        return { error: "This request is still in progress. Try again shortly.", retrySame: true };
      case "daily_limit":
        return { error: "The studio has reached its daily limit. Try again tomorrow." };
      case "rate_limit":
        return { error: "The studio is busy. Wait a minute before trying again." };
      case "started":
        break;
      default:
        return { error: "This request has closed. Start a new generation." };
    }

    const song = await requestLyrics(inputs, model, apiKey);
    if (song.error) log(song.error, song.status);
    const { data: result, error: saveError } = await db.rpc("finish_generation", {
      ...params, p_output: song.output ?? null,
    });
    if (saveError || !result?.status) {
      log("save_error", saveError?.code);
      return uncertain;
    }
    log(result.status);
    if (result.status === "saved") {
      refresh();
      return { output: result.output };
    }
    if (song.error === "rate_limit") {
      return { error: "Groq is at capacity. Try again later. No credits spent." };
    }
    if (song.error === "timeout") {
      return { error: "Generation timed out. No credits spent." };
    }
    return { error: "Couldn't save a complete song. No credits spent. Please try again." };
  } catch {
    log("connection_error");
    return uncertain;
  }
}
