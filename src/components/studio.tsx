"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check, ChevronDown, Coins, Copy, Dices, Disc3, LoaderCircle, Music2, PenLine,
  RotateCcw, WandSparkles,
} from "lucide-react";
import { costs, genres, hasIdea, ideas, languages, moods, tempos, vocals, type Mode } from "@/lib/studio";
import { checkGeneration, generateTrack } from "@/app/generate";
import GenerationResult, { LastResult } from "./generation-result";
import { notifySaved } from "./session-sync";
import RecordSleeve from "./record-sleeve";

const modes = [
  { id: "lyrics", label: "Lyrics", icon: PenLine },
  { id: "prompt", label: "Music prompt", icon: Music2 },
] as const;

const defaults = {
  idea: "",
  genre: genres[0],
  mood: moods[0],
  language: languages[0],
  instruments: "",
  vocals: vocals[0],
  tempo: tempos[1],
};

type Phase = "checking" | "waiting" | "submitting" | "ready" | "unavailable";

// Only a request ID is needed to recover a result. Never store the brief or output here.
function remember(key: string, id: string | null) {
  try {
    if (id) sessionStorage.setItem(key, id);
    else sessionStorage.removeItem(key);
  } catch {
    // The database can still find the account's active job if storage is blocked.
  }
}

type Field = keyof typeof defaults;

type StudioProps = {
  credits: number | null;
  latest: Record<Mode, string | null>;
  viewerId: string;
};

export default function Studio({ credits, latest, viewerId }: StudioProps) {
  const [mode, setMode] = useState<Mode>("lyrics");
  const [draft, setDraft] = useState(defaults);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const ideaBox = useRef<HTMLTextAreaElement>(null);

  const [phase, setPhase] = useState<Phase>("checking");
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const submitting = useRef(false);
  const request = useRef<string | null>(null);
  const storageKey = `versekit:request:${viewerId}`;
  const [otherRequest, setOtherRequest] = useState<string | null>(null);
  const tabs = useRef<BroadcastChannel | null>(null);
  const checking = phase === "checking" || phase === "waiting";
  const pending = phase !== "ready";

  // A studio already open in another tab keeps its own draft while we wait.
  useEffect(() => {
    if (pending || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(storageKey);
    tabs.current = channel;
    channel.onmessage = ({ data }) => {
      if (submitting.current || typeof data !== "string") return;
      setOtherRequest(data);
      setPhase("checking");
    };
    return () => {
      channel.close();
      tabs.current = null;
    };
  }, [storageKey, pending]);

  useEffect(() => {
    if (!checking) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let misses = 0;
    let failures = 0;
    try {
      request.current ??= sessionStorage.getItem(storageKey);
    } catch {
      // Ask the server for the current job without a browser marker.
    }

    let id = otherRequest ?? request.current;
    async function poll() {
      const job = await checkGeneration(id, viewerId).catch(() => null);
      if (stopped) return;
      if (!job || job.status === "unavailable") {
        if (++failures >= 3) setPhase("unavailable");
        else timer = setTimeout(poll, 2000);
        return;
      }
      failures = 0;
      if (job.status === "pending") {
        id = job.id;
        if (!otherRequest) {
          request.current = job.id;
          remember(storageKey, job.id);
          setMode(job.kind);
        }
        setPhase("waiting");
        timer = setTimeout(poll, 2000);
        return;
      }

      // A reload or another tab's first check may precede admission.
      if (job.status === "idle" && id && ++misses < 3) {
        timer = setTimeout(poll, 2000);
        return;
      }
      if (otherRequest) {
        setOtherRequest(null);
        setPhase("ready");
        return;
      }
      if (job.status === "idle" && id) {
        // No row yet is not proof of failure. A delayed original and its
        // retry must compete for the same (user_id, request_id) in Postgres.
        setRetrying(true);
        setPhase("ready");
        return;
      }
      setRetrying(false);
      if (job.status === "saved") {
        setMode(job.kind);
        setDraft({ ...defaults, ...job.inputs });
        setResult(job.output);
        notifySaved();
      } else if (job.status === "failed" || job.status === "expired") {
        setMode(job.kind);
        setError("Generation didn’t finish. No credits were spent. You can try again.");
      }
      request.current = null;
      remember(storageKey, null);
      setPhase("ready");
    }

    // Defer the first read so a discarded render never initiates a poll.
    timer = setTimeout(poll, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [checking, storageKey, viewerId, otherRequest]);

  const lyrics = mode === "lyrics";
  const title = hasIdea(draft.idea) ? draft.idea.trim() : "";
  const enough = credits !== null && credits >= costs[mode];
  const canGenerate = !!title && enough && !pending;
  const writing = phase === "submitting" || phase === "waiting";
  const restoring = phase === "waiting" && !title && !otherRequest;
  const buttonText = otherRequest && checking ? "In progress…" : writing ? (lyrics ? "Writing lyrics…" : "Writing prompt…")
    : phase === "checking" ? "Checking status…"
    : phase === "unavailable" ? "Status unavailable"
    : retrying ? "Retry request"
    : result ? "Generate again"
    : lyrics ? "Generate Lyrics" : "Generate Prompt";
  const creditNote = credits === null ? "Balance unavailable. Retry from the header."
    : !enough ? "You don’t have enough credits for this generation."
    : retrying && !pending ? "We couldn’t confirm the first attempt. Retrying the same brief will reuse the original request."
    : "Credits are deducted only after a successful save.";

  const details = [
    ["Genre", draft.genre],
    ["Mood", draft.mood],
    ...(lyrics
      ? [["Language", draft.language]]
      : [["Instruments", draft.instruments.trim()], ["Vocal style", draft.vocals], ["Tempo", draft.tempo]]),
  ].filter(([, value]) => value);

  const shortDetails = [draft.genre, draft.mood, lyrics ? draft.language : draft.tempo];

  async function generate() {
    if (submitting.current || !canGenerate) return;
    if (!crypto.randomUUID) {
      setError("Open the studio over HTTPS or localhost.");
      return;
    }
    submitting.current = true;
    setPhase("submitting");
    setError("");
    setResult(null);
    const id = request.current ?? crypto.randomUUID();
    request.current = id;
    remember(storageKey, id);
    tabs.current?.postMessage(id);
    const { genre, mood, language, instruments, vocals, tempo } = draft;
    const base = { idea: title, genre, mood };
    try {
      const response = await generateTrack(id, mode === "lyrics"
        ? { ...base, kind: mode, language }
        : { ...base, kind: mode, instruments, vocals, tempo }, viewerId);
      if ("checkStatus" in response) {
        setPhase("checking");
        return;
      }
      if ("error" in response) {
        setError(response.error);
        if (retrying && response.keepRequest) {
          setPhase("ready");
          return;
        }
      } else {
        setResult(response.output);
        notifySaved();
      }
      setRetrying(false);
      request.current = null;
      remember(storageKey, null);
      setPhase("ready");
    } catch {
      // A lost response can mean that the save succeeded. Only read its status.
      setPhase("checking");
    } finally {
      submitting.current = false;
    }
  }

  function clearResult() {
    setError("");
    setResult(null);
    setCopyStatus("idle");
  }

  function edit(field: Field, value: string) {
    setDraft({ ...draft, [field]: value });
    clearResult();
  }

  function reset() {
    setDraft(defaults);
    clearResult();
    ideaBox.current?.focus();
  }

  function inspire() {
    const choices = ideas.filter((idea) => idea !== title);
    edit("idea", choices[Math.floor(Math.random() * choices.length)]);
    ideaBox.current?.focus();
  }

  async function copyBrief() {
    const brief = [
      lyrics ? "Lyrics brief" : "Music prompt brief",
      `Idea: ${title}`,
      ...details.map(([label, value]) => `${label}: ${value}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(brief);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  function select(field: Field, label: string, options: string[]) {
    return (
      <label className="field">
        {label}
        <span className="relative block">
          <select value={draft[field]} onChange={(event) => edit(field, event.target.value)}>
            {options.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={16} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
        </span>
      </label>
    );
  }

  return (
    <>
      <div className="studio-heading">
        <h1>Songwriting studio</h1>
        <div className="flex items-center gap-4">
          {latest[mode] && !result && (
            <LastResult mode={mode} output={latest[mode]} disabled={pending} />
          )}
          <button className="reset" type="button" disabled={pending} onClick={reset}>
            <RotateCcw size={16} aria-hidden /> Reset
          </button>
        </div>
      </div>

      {pending && (
        <div className="generation-progress" role="status" aria-live="polite">
          {phase === "unavailable" ? (
            <>
              <span>We couldn’t check your request. Reconnect and check its status before generating again.</span>
              <button type="button" className="inspire" onClick={() => setPhase("checking")}>Check status</button>
            </>
          ) : (
            <>
              <LoaderCircle className="shrink-0 motion-safe:animate-spin" size={19} aria-hidden />
              <span>{otherRequest
                ? "Another tab is generating. Your draft will stay here until it finishes."
                : writing
                ? `Writing your ${lyrics ? "lyrics" : "music prompt"}. Please wait. Your result will appear here automatically.`
                : "Checking for a generation in progress…"}</span>
            </>
          )}
        </div>
      )}

      <div className={restoring ? "mx-auto max-w-xl" : "workspace"}>
        <fieldset disabled={pending} aria-label="Song details" className="editor panel">
          <div className="mode-switch" role="group" aria-label="Brief type">
            {modes.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => {
                  if (id === mode) return;
                  setMode(id);
                  clearResult();
                }}
              >
                <Icon size={17} aria-hidden /> {label}
              </button>
            ))}
          </div>

          {restoring ? (
            <div className="grid justify-items-center gap-5 py-5 text-center">
              <div className="w-32"><RecordSleeve mood={draft.mood} /></div>
              <p className="text-sm font-semibold text-muted">Your original brief will appear with the result.</p>
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="idea">{lyrics ? "Song idea" : "Music idea"}</label>
                <div className="idea-box">
                  <textarea
                    id="idea"
                    ref={ideaBox}
                    dir="auto"
                    maxLength={500}
                    placeholder="A midnight drive through the city after saying goodbye…"
                    value={draft.idea}
                    onChange={(event) => edit("idea", event.target.value)}
                  />
                  <div className="flex items-center justify-between px-3.5">
                    <button type="button" className="inspire" onClick={inspire}>
                      <Dices size={17} aria-hidden /> Inspire me
                    </button>
                    <span className="text-xs font-medium text-muted tabular-nums">{draft.idea.length}/500</span>
                  </div>
                </div>
              </div>

              <div className="pair">
                {select("genre", "Genre", genres)}
                {select("mood", "Mood", moods)}
              </div>

              {lyrics ? select("language", "Language", languages) : (
                <>
                  <label className="field">
                    <span>Instruments <span className="font-medium text-muted">(optional)</span></span>
                    <input
                      dir="auto"
                      placeholder="Piano, acoustic guitar, synths…"
                      value={draft.instruments}
                      maxLength={100}
                      onChange={(event) => edit("instruments", event.target.value)}
                    />
                  </label>
                  <div className="pair performance">
                    {select("vocals", "Vocal style", vocals)}
                    {select("tempo", "Tempo", tempos)}
                  </div>
                </>
              )}
            </>
          )}

          <div>
            <button
              type="button"
              disabled={!canGenerate}
              onClick={generate}
              className="generate"
              aria-labelledby="generate-label"
              aria-describedby="credit-cost preview-note"
            >
              <span id="generate-label">
                <WandSparkles size={18} aria-hidden />
                {buttonText}
              </span>
              <span className="cost" id="credit-cost"><Coins size={16} aria-hidden />{costs[mode]} credits</span>
            </button>
            <p role="status" id="preview-note" className="flex items-center justify-center gap-1.5 pt-3 text-center text-xs font-medium text-muted">
              {creditNote}
            </p>
            {error && <p className="auth-error pt-2 text-center" role="alert">{error}</p>}
          </div>
        </fieldset>

        {restoring ? null : result ? (
          <GenerationResult mode={mode} key={result} output={result} onClose={() => setResult(null)} />
        ) : (
          <section aria-label="Brief preview" className="preview panel">
            <h2 className="preview-heading"><Disc3 size={19} aria-hidden /> Track preview</h2>
            <RecordSleeve mood={draft.mood} />
            <div className="track">
              <p dir="auto" className="track-title">{title || "Untitled track"}</p>
              <p className="track-details">
                <span className="min-[860px]:hidden">{shortDetails.join(" · ")}</span>
                <span className="max-[860px]:hidden">{details.map(([, value]) => value).join(" · ")}</span>
              </p>
            </div>
            <button
              type="button"
              aria-label={copyStatus === "copied" ? "Brief copied" : "Copy brief"}
              className="copy"
              title="Copy brief"
              disabled={!title}
              onClick={copyBrief}
            >
              {copyStatus === "copied" ? <Check size={17} aria-hidden /> : <Copy size={16} aria-hidden />}
              <span>{copyStatus === "copied" ? "Copied" : "Copy brief"}</span>
            </button>
            <div role="status" className={copyStatus === "failed" ? "copy-error" : "sr-only"}>
              {copyStatus === "failed" && "Clipboard unavailable. Select the song idea to copy it manually."}
              {copyStatus === "copied" && "Brief copied"}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
