import { redirect } from "next/navigation";
import { getViewer } from "@/lib/supabase/server";
import SiteHeader from "@/components/site-header";
import Studio from "@/components/studio";

export default async function Home() {
  const { user, supabase } = await getViewer();
  if (!user?.email) redirect("/login");

  const { data, error } = await supabase
    .from("profiles")
    .select("credits")
    .eq("id", user.id)
    .single();

  if (error) console.error("Unable to read the credit balance", error.code);
  const credits = data?.credits ?? null;

  return (
    <>
      <SiteHeader email={user.email} credits={credits} />
      <main className="wrapper">
        <Studio credits={credits} />
      </main>
    </>
  );
}
