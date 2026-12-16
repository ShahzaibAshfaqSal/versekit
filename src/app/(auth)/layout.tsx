import { redirect } from "next/navigation";
import RecordSleeve from "@/components/record-sleeve";
import SiteHeader from "@/components/site-header";
import { getViewer } from "@/lib/supabase/server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getViewer();
  if (user?.email) redirect("/");

  return (
    <>
      <SiteHeader />
      <main className="wrapper auth-page">
        <div className="auth-card panel">
          <div className="auth-art" aria-hidden>
            <RecordSleeve mood="Dreamy" />
          </div>
          {children}
        </div>
      </main>
    </>
  );
}
