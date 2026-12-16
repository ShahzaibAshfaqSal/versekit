import "server-only";
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

export const authCookie = "versekit-session";

export function createSupabaseClient(cookies: CookieMethodsServer) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith("sb_publishable_")) {
    throw new Error("Set the Supabase URL and publishable key in .env.local.");
  }

  // All auth calls go through the server. Browser scripts never need the tokens.
  return createServerClient(url, key, {
    cookies,
    cookieOptions: {
      name: authCookie,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  });
}
