import "server-only";
import { cookies } from "next/headers";
import { createSupabaseClient } from "./client";

export async function actionClient() {
  const store = await cookies();
  return createSupabaseClient({
    getAll: () => store.getAll(),
    setAll(changes) {
      for (const { name, value, options } of changes) {
        store.set(name, value, options);
      }
    },
  });
}

export async function getViewer() {
  const store = await cookies();
  const supabase = createSupabaseClient({
    getAll: () => store.getAll(),
    // Server components are read-only. The proxy persists any refreshed session.
    setAll() {},
  });

  const { data, error } = await supabase.auth.getUser();
  return { user: error ? null : data.user, supabase };
}
