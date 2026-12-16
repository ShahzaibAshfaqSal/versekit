import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseClient } from "@/lib/supabase/client";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createSupabaseClient({
    getAll: () => request.cookies.getAll(),
    setAll(changes, headers) {
      // Pass refreshed cookies to both this render and the next browser request.
      for (const { name, value } of changes) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of changes) {
        response.cookies.set(name, value, options);
      }
      for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    },
  });

  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/history", "/login", "/signup"],
};
