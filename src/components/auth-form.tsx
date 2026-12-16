"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authenticate, type AuthMode } from "@/app/auth-actions";

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const signup = mode === "signup";
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [error, submit, pending] = useActionState(authenticate.bind(null, mode), "");
  const buttonLabel = signup ? "Create account" : "Log in";

  return (
    <div className="auth-content">
      <h1>{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-[15px] text-muted">
        {signup ? "Sign up to open your songwriting studio." : "Log in to your songwriting studio."}
      </p>

      <form action={submit} className="mt-6 grid gap-4" aria-busy={pending}>
        <label className="field">
          Email address
          <input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            maxLength={254}
            required
          />
        </label>

        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="relative">
            <input
              className="password-input"
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={signup ? "At least 8 characters" : "Enter your password"}
              minLength={signup ? 8 : undefined}
              maxLength={256}
              required
            />
            <button
              type="button"
              className="absolute top-px right-1 size-11 rounded-xl text-muted hover:text-accent"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
        </div>

        {signup && (
          <label className="field">
            Confirm password
            <input
              name="confirmPassword"
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repeat your password"
              maxLength={256}
              required
            />
          </label>
        )}

        {error && !pending && <p role="alert" className="auth-error">{error}</p>}
        <button className="generate auth-submit" disabled={pending}>
          {pending
            ? <><LoaderCircle className="motion-safe:animate-spin" size={18} aria-hidden />{signup ? "Creating account…" : "Logging in…"}</>
            : <>{buttonLabel}<ArrowRight size={18} aria-hidden /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm font-medium text-muted">
        {signup ? "Already have an account?" : "New to Versekit?"}{" "}
        <Link href={signup ? "/login" : "/signup"} className="font-extrabold text-accent hover:underline">
          {signup ? "Log in" : "Sign up"}
        </Link>
      </p>
    </div>
  );
}
