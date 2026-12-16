"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authCookie } from "@/lib/supabase/client";
import { actionClient } from "@/lib/supabase/server";

export type AuthMode = "login" | "signup";

export async function authenticate(mode: AuthMode, _previous: string, form: FormData) {
  if (mode !== "login" && mode !== "signup") return "Choose Log in or Sign up.";

  const rawEmail = form.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const password = form.get("password");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Enter a valid email address.";
  }
  if (typeof password !== "string" || !password || password.length > 256) {
    return "Enter your password.";
  }

  const signup = mode === "signup";
  if (signup) {
    if (password.trim().length < 8) return "Use at least 8 characters for your password.";
    if (new TextEncoder().encode(password).length > 72) return "Use a shorter password (72 bytes maximum).";
    if (password !== form.get("confirmPassword")) return "The passwords do not match.";
  }

  const unavailable = "We couldn't reach the sign-in service. Please try again shortly.";
  try {
    const { auth } = await actionClient();
    const { data, error } = signup
      ? await auth.signUp({ email, password })
      : await auth.signInWithPassword({ email, password });

    if (error) {
      if (error.status === 429) return "Too many attempts. Wait a few minutes and try again.";
      if (!error.status || error.status >= 500) return unavailable;
      if (signup && error.code === "weak_password") return "Choose a stronger password and try again.";
      return signup
        ? "We couldn't create your account. Check your details or try logging in."
        : "Email or password is incorrect.";
    }
    if (!data.session) return "Check your email to confirm your account, then log in.";
  } catch {
    return unavailable;
  }

  redirect("/");
}

export async function logout() {
  const store = await cookies();
  try {
    const { auth } = await actionClient();
    const { error } = await auth.signOut({ scope: "local" });
    if (error) console.warn("Supabase could not revoke the session during logout.");
  } catch {
    console.warn("Supabase was unavailable during logout.");
  }

  // Always sign out this browser, even if remote revocation failed.
  for (const { name } of store.getAll()) {
    if (name === authCookie || name.startsWith(authCookie + ".")) store.delete(name);
  }
  redirect("/login");
}
