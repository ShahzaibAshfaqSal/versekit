"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type Props = { signedIn: boolean; history?: boolean };

// The session cookie is HTTP-only. Tell other tabs to discard their old view
// when the signed-out screen appears. Never send tokens or saved text.
export default function SessionSync({ signedIn, history }: Props) {
  const router = useRouter();

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("versekit:session");
    if (!signedIn) channel.postMessage("signed-out");
    else {
      channel.onmessage = ({ data }) => {
        if (data === "signed-out") window.location.replace("/login");
        if (data === "saved" && history) router.refresh();
      };
    }
    return () => channel.close();
  }, [signedIn, history, router]);

  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (signedIn && event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [signedIn]);

  return null;
}

export function notifySaved() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("versekit:session");
  channel.postMessage("saved");
  channel.close();
}
