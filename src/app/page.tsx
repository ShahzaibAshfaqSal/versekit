import { redirect } from "next/navigation";
import { getViewer } from "@/lib/supabase/server";
import SiteHeader from "@/components/site-header";
import type { Mode } from "@/lib/studio";
import Studio from "@/components/studio";

export default async function Home() {
  const { user, supabase } = await getViewer();
  if (!user?.email) redirect("/login");

  const latest = (kind: Mode) =>
    supabase.from("generations").select("output").eq("user_id", user.id).eq("kind", kind)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();

  const [profile, lyrics, prompt] = await Promise.all([
    supabase.from("profiles").select("credits").eq("id", user.id).single(),
    latest("lyrics"),
    latest("prompt"),
  ]);
  if (profile.error) console.error("Unable to read the credit balance", profile.error.code);
  if (lyrics.error || prompt.error) console.error("Unable to read the latest generation", lyrics.error?.code ?? prompt.error?.code);
  const credits = profile.data?.credits ?? null;

  return (
    <>
      <SiteHeader email={user.email} credits={credits} />
      <main className="wrapper">
        <Studio
          key={user.id}
          viewerId={user.id}
          credits={credits}
          latest={{ lyrics: lyrics.data?.output ?? null, prompt: prompt.data?.output ?? null }}
        />
      </main>
    </>
  );
}
