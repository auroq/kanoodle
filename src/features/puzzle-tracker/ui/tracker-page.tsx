"use client";

import { useEffect, useMemo } from "react";
import { HttpPuzzleApiClient } from "../client/puzzle-api-client";
import { usePuzzleTracker } from "../commands/use-puzzle-tracker";
import { TrackerView } from "./tracker-view";

export function TrackerPage() {
  const client = useMemo(() => new HttpPuzzleApiClient(), []);
  const tracker = usePuzzleTracker(client);
  const { reload } = tracker;

  useEffect(() => {
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  return <TrackerView tracker={tracker} />;
}
