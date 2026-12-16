import { Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function LyricsResult({ output, onClose }: { output: string; onClose: () => void }) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, []);

  async function copyLyrics() {
    try {
      await navigator.clipboard.writeText(output);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <section className="panel lyrics-result" aria-label="Lyrics result">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <h2 ref={heading} tabIndex={-1} className="mr-auto scroll-mt-8 font-extrabold outline-none">Saved lyrics</h2>
        <button type="button" className="inspire" onClick={copyLyrics}>
          {copy === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {copy === "copied" ? "Copied" : "Copy lyrics"}
        </button>
        <button type="button" className="theme-toggle" onClick={onClose} aria-label="Back to preview">
          <X size={18} aria-hidden />
        </button>
      </div>
      {copy === "failed" && <p role="alert" className="copy-error">Select the lyrics to copy them manually.</p>}
      <div tabIndex={0} className="lyrics-text">
        {output.split("\n\n").map((part, index) => {
          const [label, ...lines] = part.split("\n");
          return (
            <div key={index}>
              <h3 className="mb-1 text-sm font-bold text-accent">{label}</h3>
              <p dir="auto" className="whitespace-pre-wrap">{lines.join("\n")}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
