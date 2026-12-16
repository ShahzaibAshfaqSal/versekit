import { redirect } from "next/navigation";
import { getViewer } from "@/lib/supabase/server";
import SiteHeader from "@/components/site-header";
import Studio from "@/components/studio";

export default async function Home() {
  const { user, supabase } = await getViewer();
  if (!user?.email) redirect("/login");

  const [profile, latest] = await Promise.all([
    supabase.from("profiles").select("credits").eq("id", user.id).single(),
    supabase.from("generations").select("output").eq("user_id", user.id).eq("kind", "lyrics")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (profile.error) console.error("Unable to read the credit balance", profile.error.code);
  if (latest.error) console.error("Unable to read the last lyrics", latest.error.code);
  const credits = profile.data?.credits ?? null;

  return (
    <>
      <SiteHeader email={user.email} credits={credits} />
      <main className="wrapper">
        <Studio key={user.id} viewerId={user.id} credits={credits} latestLyrics={latest.data?.output ?? null} />
      </main>
    </>
  );
}
