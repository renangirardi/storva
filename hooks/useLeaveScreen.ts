"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** `leave` goes to `path`; `leaving` stays true from then on. */
export function useLeaveScreen(path: string) {
  const router = useRouter();
  // Set once the screen has saved or deleted, so the live query seeing the
  // record gone does not flash its "not found" message on the way out.
  const [leaving, setLeaving] = useState(false);
  function leave() {
    setLeaving(true);
    router.push(path);
  }
  return { leaving, leave };
}
