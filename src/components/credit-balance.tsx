"use client";

import { Coins, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export default function CreditBalance({ credits }: { credits: number | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (credits === null) {
    return (
      <button
        type="button"
        className="rounded-xl px-2 text-[13px] text-accent hover:bg-tint"
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
        aria-label="Retry loading balance"
      >
        <RefreshCw size={16} aria-hidden className={pending ? "motion-safe:animate-spin" : ""} />
        {pending ? "Loading…" : "Retry balance"}
      </button>
    );
  }

  return (
    <span
      className="flex items-center gap-1.5 rounded-full bg-tint px-3 py-2 text-[13px] font-bold text-accent sm:text-sm"
      role="status"
    >
      <Coins size={17} aria-hidden />
      <span>{credits} {credits === 1 ? "credit" : "credits"}</span>
    </span>
  );
}
