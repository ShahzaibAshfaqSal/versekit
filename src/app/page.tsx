import { AudioLines, Coins } from "lucide-react";
import { startingCredits } from "@/lib/studio";
import Studio from "@/components/studio";
import ThemeToggle from "@/components/theme-toggle";

export default function Home() {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="wrapper flex h-16 items-center justify-between sm:h-18">
          <div className="flex items-center gap-2 text-[21px] font-extrabold tracking-[-0.045em] sm:gap-2.5 sm:text-2xl">
            <span className="brand-icon">
              <AudioLines size={22} strokeWidth={2.5} />
            </span>
            Versekit
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="flex items-center gap-1.5 rounded-full bg-tint px-3 py-2 text-[13px] font-bold text-accent sm:text-sm">
              <Coins size={17} aria-hidden />
              <span><span className="sr-only">Preview balance </span>{startingCredits} credits</span>
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="wrapper">
        <Studio />
      </main>
    </>
  );
}
