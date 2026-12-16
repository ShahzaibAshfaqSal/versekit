import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import SiteHeader from "@/components/site-header";
import Studio from "@/components/studio";

export default async function Home() {
  const user = await currentUser();
  if (!user?.email) redirect("/login");

  return (
    <>
      <SiteHeader email={user.email} />
      <main className="wrapper">
        <Studio />
      </main>
    </>
  );
}
