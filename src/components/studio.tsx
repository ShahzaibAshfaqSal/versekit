"use client";

import { useRef, useState } from "react";
import {
  Check, ChevronDown, Coins, Copy, Dices, Disc3, LoaderCircle, Music2, PenLine,
  RotateCcw, WandSparkles,
} from "lucide-react";
import { costs, genres, ideas, languages, moods, tempos, vocals, type Mode } from "@/lib/studio";
import { generateTrack } from "@/app/generate";
import GenerationResult from "./generation-result";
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

  const [pending, setPending] = useState(false);
  const [failures, setFailures] = useState<Partial<Record<Mode, { error: string; retryId?: string }>>>({});
  const { error, retryId } = failures[mode] ?? {};
  const [result, setResult] = useState<string | null>(null);
  const submitting = useRef(false);

  const lyrics = mode === "lyrics";
  const title = draft.idea.trim();
  const enough = credits !== null && credits >= costs[mode];
  const canGenerate = !!title && (enough || !!retryId) && !pending;
  const buttonText = pending ? (lyrics ? "Writing lyrics…" : "Writing prompt…")
    : retryId ? "Retry request"
    : result ? "Generate again"
    : lyrics ? "Generate Lyrics" : "Generate Prompt";
  const creditNote = pending ? "Writing your track. Leave this page open."
    : credits === null ? "Balance unavailable. Retry from the header."
    : !enough ? "You don’t have enough credits for this generation."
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
      setFailures({ ...failures, [mode]: { error: "Open the studio over HTTPS or localhost." } });
      return;
    }
    submitting.current = true;
    setPending(true);
    setFailures({ ...failures, [mode]: undefined });
    const id = retryId ?? crypto.randomUUID();
    const { genre, mood, language, instruments, vocals, tempo } = draft;
    const base = { idea: title, genre, mood };
    try {
      const response = await generateTrack(id, mode === "lyrics"
        ? { ...base, kind: mode, language }
        : { ...base, kind: mode, instruments, vocals, tempo }, viewerId);
      if ("error" in response) {
        setFailures({ ...failures, [mode]: { error: response.error, retryId: response.retrySame ? id : undefined } });
      } else {
        setResult(response.output);
      }
    } catch {
      setFailures({ ...failures, [mode]: { error: "Connection lost. Retry to recover any saved result.", retryId: id } });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function clearResult() {
    setFailures({});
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
            <button type="button" className="inspire" disabled={pending} onClick={() => setResult(latest[mode])}>
              {lyrics ? "Last lyrics" : "Last prompt"}
            </button>
          )}
          <button className="reset" type="button" disabled={pending} onClick={reset}>
            <RotateCcw size={16} aria-hidden /> Reset
          </button>
        </div>
      </div>

      <div className="workspace">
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
                  setResult(null);
                  setCopyStatus("idle");
                }}
              >
                <Icon size={17} aria-hidden /> {label}
              </button>
            ))}
          </div>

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
                {pending ? <LoaderCircle size={18} aria-hidden className="motion-safe:animate-spin" /> : <WandSparkles size={18} aria-hidden />}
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

        {result ? (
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
