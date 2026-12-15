"use client";

import { useRef, useState } from "react";
import { Check, ChevronDown, Copy, Dices, Music2, PenLine, RotateCcw } from "lucide-react";
import { costs, genres, ideas, languages, moods, tempos, vocals, type Mode } from "@/lib/studio";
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

export default function Studio() {
  const [mode, setMode] = useState<Mode>("lyrics");
  const [draft, setDraft] = useState(defaults);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const ideaBox = useRef<HTMLTextAreaElement>(null);

  const lyrics = mode === "lyrics";
  const title = draft.idea.trim();
  const details = lyrics
    ? [draft.genre, draft.mood, draft.language]
    : [draft.genre, draft.mood, draft.instruments.trim(), draft.vocals, draft.tempo].filter(Boolean);

  function edit(field: Field, value: string) {
    setDraft({ ...draft, [field]: value });
    setCopyStatus("idle");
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
      `Genre: ${draft.genre}`,
      `Mood: ${draft.mood}`,
      ...(lyrics
        ? [`Language: ${draft.language}`]
        : [
            draft.instruments.trim() && `Instruments: ${draft.instruments.trim()}`,
            `Vocal style: ${draft.vocals}`,
            `Tempo: ${draft.tempo}`,
          ]),
    ].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(brief);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  function select(field: Field, label: string, options: string[]) {
    return (
      <label>
        {label}
        <span className="relative mt-2 block">
          <select value={draft[field]} onChange={(event) => edit(field, event.target.value)}>
            {options.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute top-3.5 right-3 text-muted" />
        </span>
      </label>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-label="Song details" className="panel space-y-5 bg-white p-5 sm:p-7">
        <div className="flex rounded-xl bg-[#f4f3f8] p-1" role="group" aria-label="Brief type">
          {modes.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              className="mode"
              onClick={() => {
                setMode(id);
                setCopyStatus("idle");
              }}
            >
              <Icon size={17} /> {label}
            </button>
          ))}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="idea">Song idea</label>
            <button className="inline-action" onClick={inspire}>
              <Dices size={16} /> Inspire me
            </button>
          </div>
          <div className="relative">
            <textarea
              id="idea"
              ref={ideaBox}
              dir="auto"
              maxLength={500}
              placeholder="A midnight drive through the city after saying goodbye…"
              value={draft.idea}
              onChange={(event) => edit("idea", event.target.value)}
            />
            <span className="absolute right-3 bottom-2 text-xs font-medium text-muted">
              {draft.idea.length}/500
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {select("genre", "Genre", genres)}
          {select("mood", "Mood", moods)}
        </div>

        {lyrics ? select("language", "Language", languages) : (
          <>
            <label className="block">
              Instruments
              <input
                className="mt-2"
                placeholder="e.g. Piano, acoustic guitar, synths"
                value={draft.instruments}
                maxLength={100}
                onChange={(event) => edit("instruments", event.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              {select("vocals", "Vocal style", vocals)}
              {select("tempo", "Tempo", tempos)}
            </div>
          </>
        )}

        <button className="primary" disabled={!title} onClick={copyBrief}>
          {copyStatus === "copied" ? <Check size={18} /> : <Copy size={17} />}
          <span aria-live="polite">{copyStatus === "copied" ? "Brief copied" : "Copy brief"}</span>
        </button>
        {copyStatus === "failed" && (
          <p role="alert" className="text-sm text-red-700">
            Clipboard unavailable. Select and copy the text in the preview.
          </p>
        )}
      </section>

      <section aria-label="Brief preview" className="panel preview flex flex-col p-5 sm:p-7">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">{lyrics ? "Lyrics" : "Music prompt"} brief</h2>
          <button
            className="inline-action text-muted"
            onClick={() => {
              setDraft(defaults);
              setCopyStatus("idle");
              ideaBox.current?.focus();
            }}
          >
            <RotateCcw size={15} /> Reset
          </button>
        </div>
        <div className="my-auto py-9 text-center">
          <RecordSleeve mood={draft.mood} />
          <p dir="auto" className="mt-9 text-2xl font-extrabold tracking-tight wrap-anywhere">
            {title || "Untitled track"}
          </p>
          <p className="mt-2 text-sm leading-6 font-semibold text-muted wrap-anywhere">
            {details.join("   ·   ")}
          </p>
        </div>
        <p className="border-t border-[#dfdbee] pt-5 text-center text-[13px] font-medium text-muted">
          {lyrics ? "Lyrics cost" : "Music prompts cost"} {costs[mode]} credits. Previewing is free.
        </p>
      </section>
    </div>
  );
}
