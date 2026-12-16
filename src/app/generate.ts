"use server";

import { createClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { requestLyrics, requestPrompt, type LyricsInput, type PromptInput } from "@/lib/groq";
import { costs, genres, hasIdea, languages, moods, tempos, vocals, type Mode } from "@/lib/studio";
import { getViewer } from "@/lib/supabase/server";

type Result = { output: string } | { error: string; keepRequest?: boolean } | { checkStatus: true };

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uncertain = { checkStatus: true } as const;

type Status =
  | { status: "idle" | "unavailable" }
  | { status: "pending" | "failed" | "expired"; kind: Mode; id: string }
  | { status: "saved"; kind: Mode; id: string; inputs: LyricsInput | PromptInput; output: string };

// Never call start_generation to check progress. It can admit a new paid request.
export async function checkGeneration(requestId: string | null, viewerId: string): Promise<Status> {
  const { user, supabase } = await getViewer();
  if (!user?.email || user.id !== viewerId) return { status: "unavailable" };

  const id = typeof requestId === "string" && requestIdPattern.test(requestId) ? requestId : null;
  const { data, error } = await supabase.rpc("generation_status", { p_request_id: id });
  if (error || !data?.status) {
    console.error("Unable to check generation status", error?.code);
    return { status: "unavailable" };
  }
  // A newly opened tab can render the old balance just before another tab
  // saves. Its first status check then sees "idle" without a request ID.
  if (data.status === "saved" || data.status === "idle") refresh();
  return data;
}

type Draft = ({ kind: "lyrics" } & LyricsInput) | ({ kind: "prompt" } & PromptInput);

function parseDraft(draft: Draft) {
  if (typeof draft?.idea !== "string" || draft.idea.length > 500 || !hasIdea(draft.idea) || !genres.includes(draft.genre) || !moods.includes(draft.mood)) {
    return null;
  }
  const base = { idea: draft.idea.trim(), genre: draft.genre, mood: draft.mood };
  if (draft.kind === "lyrics" && languages.includes(draft.language)) {
    return { kind: "lyrics", inputs: { ...base, language: draft.language } } as const;
  }
  if (draft.kind === "prompt" && typeof draft.instruments === "string" &&
      draft.instruments.length <= 100 && !/[\0\p{Cs}]/u.test(draft.instruments) &&
      vocals.includes(draft.vocals) && tempos.includes(draft.tempo)) {
    return {
      kind: "prompt",
      inputs: { ...base, instruments: draft.instruments.trim(), vocals: draft.vocals, tempo: draft.tempo },
    } as const;
  }
  return null;
}

export async function generateTrack(requestId: string, draft: Draft, viewerId: string): Promise<Result> {
  const parsed = parseDraft(draft);
  if (!parsed || typeof requestId !== "string" || !requestIdPattern.test(requestId)) {
    return { error: "Enter a music idea and check the selected settings.", keepRequest: true };
  }
  const { kind, inputs } = parsed;

  const { user } = await getViewer();
  if (!user?.email || user.id !== viewerId) {
    return { error: "Your session changed. Reload the page and sign in again.", keepRequest: true };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";
  if (!url || !secret?.startsWith("sb_secret_") || !apiKey || model !== "openai/gpt-oss-120b") {
    console.error("Generation is missing a server key or has an unsupported model.");
    return { error: "Generation is unavailable. Please try again later.", keepRequest: true };
  }

  // Never pass browser cookies to the privileged client.
  const db = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const params = { p_user_id: user.id, p_request_id: requestId, p_inputs: inputs };
  const started = Date.now();
  function log(state: string, code?: number | string) {
    console.info(kind, { requestId, state, code, ms: Date.now() - started });
  }

  try {
    const { data: job, error } = await db.rpc("start_generation", { ...params, p_kind: kind });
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
        return { error: `You need ${costs[kind]} credits for this generation.`, keepRequest: true };
      case "conflict":
        refresh();
        return { error: "Your previous request used different settings. Check History before starting another generation." };
      case "busy":
      case "pending":
        return uncertain;
      case "daily_limit":
        return { error: "The studio has reached its daily limit. Try again tomorrow.", keepRequest: true };
      case "rate_limit":
        return { error: "The studio is busy. Wait a minute before trying again.", keepRequest: true };
      case "started":
        break;
      default:
        return { error: "This request has closed. Start a new generation." };
    }

    const generation = kind === "lyrics"
      ? await requestLyrics(inputs, model, apiKey)
      : await requestPrompt(inputs, model, apiKey);
    if (generation.error) log(generation.error, generation.status);
    const { data: result, error: saveError } = await db.rpc("finish_generation", {
      ...params, p_output: generation.output ?? null,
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
    if (generation.error === "rate_limit") {
      return { error: "Groq is at capacity. Try again later. No credits spent." };
    }
    if (generation.error === "timeout") {
      return { error: "Generation timed out. No credits spent." };
    }
    return { error: "Couldn't save a complete result. No credits spent. Please try again." };
  } catch {
    log("connection_error");
    return uncertain;
  }
}
