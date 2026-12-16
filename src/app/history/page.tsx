import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, History } from "lucide-react";
import SiteHeader from "@/components/site-header";
import { getViewer } from "@/lib/supabase/server";
import HistoryList from "./history-list";

export const metadata = { title: "History | Versekit" };

const filters = { all: "All", lyrics: "Lyrics", prompt: "Music prompts" };
const pageSize = 10;

function historyUrl(kind: string, page = 1) {
  const params = new URLSearchParams();
  if (kind !== "all") params.set("kind", kind);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/history?${params}` : "/history";
}

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const { user, supabase } = await getViewer();
  if (!user?.email) redirect("/login");

  const params = await searchParams;
  const kind = params.kind === "lyrics" || params.kind === "prompt" ? params.kind : "all";
  const page = typeof params.page === "string" && /^[1-9]\d{0,6}$/.test(params.page)
    ? Number(params.page) : 1;
  const start = (page - 1) * pageSize;

  // Read with the user's session so the database also enforces ownership.
  const query = supabase.from("generations")
    .select("id, kind, inputs, output, credits_spent, created_at", { count: "exact" })
    .eq("user_id", user.id);
  if (kind !== "all") query.eq("kind", kind);

  const [profile, history] = await Promise.all([
    supabase.from("profiles").select("credits").eq("id", user.id).single(),
    query.order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(start, start + pageSize - 1),
  ]);
  if (page > 1 && (history.error?.code === "PGRST103" || history.data?.length === 0)) {
    redirect(historyUrl(kind));
  }
  if (profile.error) console.error("Unable to read the credit balance", profile.error.code);
  if (history.error) console.error("Unable to read generation history", history.error.code);
  const pages = Math.ceil((history.count ?? 0) / pageSize);

  return (
    <>
      <SiteHeader email={user.email} credits={profile.data?.credits ?? null} history />
      <main className="wrapper">
        <div className="studio-heading history-heading">
          <div className="min-w-0">
            <h1>Generation history</h1>
            <p className="truncate text-sm text-muted md:hidden">{user.email}</p>
          </div>
          <nav className="history-filters" aria-label="Filter history">
            {Object.entries(filters).map(([value, label]) => (
              <Link key={value} href={historyUrl(value)} prefetch={false}
                aria-current={value === kind ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
        </div>

        {history.error ? (
          <section className="panel history-notice" role="alert">
            <p>We couldn’t load your history.</p>
            <Link href={historyUrl(kind, page)} className="workspace-link">Try again</Link>
          </section>
        ) : !history.data.length ? (
          <section className="panel history-notice">
            <History size={32} className="text-accent" aria-hidden />
            <h2>{kind === "all" ? "No saved generations yet" : `No saved ${filters[kind].toLowerCase()} yet`}</h2>
            <p className="text-sm font-medium text-muted">Your saved work will appear here after you generate it.</p>
            <Link href="/" className="workspace-link">Open studio</Link>
          </section>
        ) : (
          <HistoryList key={`${user.id}-${kind}-${page}`} items={history.data} />
        )}

        {pages > 1 && (
          <nav className="history-pages" aria-label="History pages">
            {page > 1 && (
              <Link href={historyUrl(kind, page - 1)} className="workspace-link" prefetch={false}>
                <ChevronLeft size={16} aria-hidden /> Newer
              </Link>
            )}
            <span>Page {page} of {pages}</span>
            {page < pages && (
              <Link href={historyUrl(kind, page + 1)} className="workspace-link" prefetch={false}>
                Older <ChevronRight size={16} aria-hidden />
              </Link>
            )}
          </nav>
        )}
      </main>
    </>
  );
}
