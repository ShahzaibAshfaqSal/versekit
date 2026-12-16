import { AudioLines, Coins, LogOut } from "lucide-react";
import { logout } from "@/app/auth-actions";
import { startingCredits } from "@/lib/studio";
import ThemeToggle from "./theme-toggle";

export default function SiteHeader({ email }: { email?: string }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="wrapper flex h-16 items-center justify-between sm:h-18">
        <div className="flex items-center gap-2 text-[21px] font-extrabold tracking-[-0.045em] sm:gap-2.5 sm:text-2xl">
          <span className="brand-icon">
            <AudioLines size={22} strokeWidth={2.5} aria-hidden />
          </span>
          <span className={email ? "max-[370px]:sr-only" : ""}>Versekit</span>
        </div>
        <div className="flex items-center gap-1 sm:gap-4">
          {email && (
            <>
              <span className="hidden max-w-52 truncate text-sm font-semibold text-muted md:block" title={email}>
                {email}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-tint px-3 py-2 text-[13px] font-bold text-accent sm:text-sm">
                <Coins size={17} aria-hidden />
                <span><span className="sr-only">Preview balance </span>{startingCredits} credits</span>
              </span>
            </>
          )}
          <ThemeToggle />
          {email && (
            <form action={logout} className="flex">
              <button className="min-w-11 rounded-xl text-muted hover:bg-tint hover:text-accent sm:px-3" title="Log out">
                <LogOut size={18} aria-hidden />
                <span className="max-sm:sr-only">Log out</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
