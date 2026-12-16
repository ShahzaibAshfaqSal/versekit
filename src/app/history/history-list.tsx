"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ChevronRight, Coins, Music2, PenLine } from "lucide-react";
import GenerationResult from "@/components/generation-result";
import type { Mode } from "@/lib/studio";

type Entry = {
  id: string;
  kind: Mode;
  created_at: string;
  credits_spent: number;
  output: string;
  inputs: Record<string, string>;
};

const fields = [
  ["genre", "Genre"], ["mood", "Mood"], ["language", "Language"],
  ["instruments", "Instruments"], ["vocals", "Vocal style"], ["tempo", "Tempo"],
];

const subscribe = () => () => {};

function SavedAt({ date }: { date: string }) {
  // Use UTC during hydration, then the reader's local time zone.
  const local = useSyncExternalStore(subscribe, () => true, () => false);
  const time = new Date(date);
  return (
    <time dateTime={date}>
      {time.toLocaleString("en-GB", {
        dateStyle: "medium", timeStyle: "short", timeZone: local ? undefined : "UTC",
      })}{!local && " UTC"}
    </time>
  );
}

function title(item: Entry) {
  return item.inputs.idea?.trim() || (item.kind === "lyrics" ? "Untitled lyrics" : "Untitled prompt");
}

export default function HistoryList({ items }: { items: Entry[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find(item => item.id === selectedId) ?? items[0];
  const detail = useRef<HTMLElement>(null);
  const lastButton = useRef<HTMLButtonElement | null>(null);

  function open(id: string, button: HTMLButtonElement) {
    lastButton.current = button;
    setSelectedId(id);
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 859px)").matches) {
        detail.current?.focus({ preventScroll: true });
        detail.current?.scrollIntoView({ block: "start" });
      }
    });
  }

  function back() {
    setSelectedId(null);
    requestAnimationFrame(() => lastButton.current?.focus());
  }

  return (
    <div className="history-layout" data-open={!!selectedId}>
      <ol className="panel history-list" aria-label="Saved generations">
        {items.map(item => {
          const lyrics = item.kind === "lyrics";
          const Icon = lyrics ? PenLine : Music2;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-controls="history-detail"
                aria-current={item.id === selected.id ? "true" : undefined}
                onClick={event => open(item.id, event.currentTarget)}
              >
                <span className="history-kind">
                  <Icon size={15} aria-hidden /> {lyrics ? "Lyrics" : "Music prompt"}
                  <span className="ml-auto inline-flex items-center gap-1 text-muted">
                    <Coins size={14} aria-hidden /> {item.credits_spent} credits
                  </span>
                </span>
                <span dir="auto" className="line-clamp-2 text-start text-base leading-snug font-extrabold wrap-anywhere">
                  {title(item)}
                </span>
                <span className="flex items-center justify-between text-xs font-medium text-muted">
                  <SavedAt date={item.created_at} />
                  <ChevronRight size={16} aria-hidden />
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <article id="history-detail" ref={detail} tabIndex={-1} className="history-detail" aria-label="Selected generation">
        <button type="button" className="history-back" onClick={back}>
          <ArrowLeft size={16} aria-hidden /> Back to history
        </button>
        <section className="history-brief" aria-label="Original brief">
          <div className="flex flex-wrap justify-between gap-2 text-xs font-medium text-muted">
            <span className="font-bold text-accent">Your brief</span>
            <SavedAt date={selected.created_at} />
          </div>
          <p dir="auto" className="my-3 font-bold whitespace-pre-wrap wrap-anywhere">{title(selected)}</p>
          <dl className="flex flex-wrap gap-x-4 gap-y-2 text-[13px]">
            {fields.map(([key, label]) => selected.inputs[key] && (
              <div key={key} className="min-w-0">
                <dt className="text-xs text-muted">{label}</dt>
                <dd dir="auto" className="font-semibold wrap-anywhere">{selected.inputs[key]}</dd>
              </div>
            ))}
          </dl>
        </section>
        <GenerationResult key={selected.id} mode={selected.kind} output={selected.output} />
      </article>
    </div>
  );
}
