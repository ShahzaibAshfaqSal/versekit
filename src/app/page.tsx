import { AudioLines, Coins } from "lucide-react";
import { startingCredits } from "@/lib/studio";
import Studio from "@/components/studio";

export default function Home() {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="wrapper flex h-18 items-center justify-between">
          <div className="flex items-center gap-2.5 text-[23px] font-extrabold tracking-tight">
            <span className="grid size-9 place-items-center rounded-xl bg-accent text-white">
              <AudioLines size={23} strokeWidth={2.6} />
            </span>
            Versekit
          </div>
          <div className="flex items-center gap-3 text-sm font-bold">
            <span className="text-muted">Preview</span>
            <span className="flex items-center gap-2 rounded-full bg-lilac px-3.5 py-2 text-accent">
              <Coins size={17} /> {startingCredits} credits
            </span>
          </div>
        </div>
      </header>
      <main className="wrapper py-8 sm:py-12">
        <h1 className="text-3xl font-extrabold tracking-[-0.045em] sm:text-4xl">
          Songwriting studio
        </h1>
        <p className="mt-2 mb-7 text-muted">Create a brief for your lyrics or music prompt.</p>
        <Studio />
      </main>
    </>
  );
}
