import Link from "next/link";
import { AudioLines, History, LogOut, PanelLeft } from "lucide-react";
import { logout } from "@/app/auth-actions";
import SessionSync from "./session-sync";
import CreditBalance from "./credit-balance";
import ThemeToggle from "./theme-toggle";

type HeaderProps = { email: string; credits: number | null; history?: boolean } | { email?: never; credits?: never; history?: never };

export default function SiteHeader({ email, credits, history }: HeaderProps) {
  return (
    <header className="border-b border-line bg-surface">
      <SessionSync signedIn={!!email} history={history} />
      <div className="wrapper flex h-16 items-center justify-between gap-2 sm:h-18">
        <div className="flex items-center gap-2 text-[21px] font-extrabold tracking-[-0.045em] sm:gap-2.5 sm:text-2xl">
          <span className="brand-icon">
            <AudioLines size={22} strokeWidth={2.5} aria-hidden />
          </span>
          <span className={email ? "max-[450px]:sr-only" : ""}>Versekit</span>
        </div>
        <div className="flex min-w-0 items-center gap-1 sm:gap-4">
          {email && (
            <>
              <span className="hidden max-w-52 truncate text-sm font-semibold text-muted md:block" title={email}>
                {email}
              </span>
              <Link
                href={history ? "/" : "/history"}
                prefetch={false}
                className="workspace-link"
                title={history ? "Studio" : "History"}
              >
                {history ? <PanelLeft size={17} aria-hidden /> : <History size={17} aria-hidden />}
                <span className="max-[369px]:sr-only">{history ? "Studio" : "History"}</span>
              </Link>
              <CreditBalance credits={credits} />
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
