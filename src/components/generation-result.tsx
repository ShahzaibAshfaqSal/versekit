import type { Mode } from "@/lib/studio";
import { Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = { mode: Mode; output: string; onClose?: () => void; closeLabel?: string };

export default function GenerationResult({ mode, output, onClose, closeLabel = "Back to preview" }: Props) {
  const name = mode === "lyrics" ? "lyrics" : "prompt";
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const inStudio = !!onClose;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!inStudio) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [inStudio]);

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(output);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <section className="panel generation-result" aria-label={mode === "lyrics" ? "Lyrics result" : "Music prompt result"}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <h2 ref={heading} tabIndex={-1} className="mr-auto scroll-mt-8 font-extrabold outline-none">Saved {name}</h2>
        <button type="button" className="inspire" onClick={copyOutput}>
          {copy === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {copy === "copied" ? "Copied" : `Copy ${name}`}
        </button>
        {onClose && (
          <button type="button" className="theme-toggle" onClick={onClose} aria-label={closeLabel}>
            <X size={18} aria-hidden />
          </button>
        )}
      </div>
      {copy === "failed" && <p role="alert" className="copy-error">Select the text to copy it manually.</p>}
      <div tabIndex={0} className="generation-text">
        {output.split("\n\n").map((part, index) => {
          if (mode === "prompt") return <p key={index} dir="auto">{part}</p>;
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

export function LastResult({ mode, output, disabled }: { mode: Mode; output: string; disabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const label = mode === "lyrics" ? "Last lyrics" : "Last prompt";

  return (
    <>
      <button type="button" className="inspire" disabled={disabled} onClick={() => {
        setOpen(true);
        dialog.current?.showModal();
      }}>
        {label}
      </button>
      <dialog ref={dialog} aria-label={label} className="saved-dialog" onClose={() => setOpen(false)}>
        {open && (
          <GenerationResult mode={mode} output={output} onClose={() => dialog.current?.close()} closeLabel="Close saved result" />
        )}
      </dialog>
    </>
  );
}
