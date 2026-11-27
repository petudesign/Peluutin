import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { PlayerId } from "../types";

interface ClockStart {
  seconds?: number;
  clockRunning?: boolean;
  startedAt?: number;
}

/**
 * The match clock. While it runs, every player on the field gains the elapsed seconds.
 * It follows wall-clock time, so a phone that slept or a reloaded page catches up on the next tick.
 */
export function useMatchClock(
  initial: ClockStart | null,
  lineup: PlayerId[],
  setMinutes: Dispatch<SetStateAction<Record<PlayerId, number>>>,
) {
  const [seconds, setSeconds] = useState(initial?.seconds || 0);
  const [running, setRunning] = useState(initial?.clockRunning === true);
  const [startedAt, setStartedAt] = useState(initial?.startedAt);
  const clockStartedAtRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!running || !startedAt) return;
    if (clockStartedAtRef.current === undefined) {
      const restoredSeconds = Math.max(seconds, Math.floor(Math.max(0, Date.now() - startedAt) / 1000));
      clockStartedAtRef.current = performance.now() - restoredSeconds * 1000;
    }
    const syncClock = () => {
      const nextSeconds = Math.max(seconds, Math.floor((performance.now() - clockStartedAtRef.current!) / 1000));
      const delta = nextSeconds - seconds;
      if (delta <= 0) return;
      setSeconds(nextSeconds);
      setMinutes((current) => {
        const next = { ...current };
        lineup.filter(Boolean).forEach((id) => {
          next[id] = (next[id] || 0) + delta;
        });
        return next;
      });
    };
    const timer = setInterval(syncClock, 1000);
    document.addEventListener("visibilitychange", syncClock);
    window.addEventListener("focus", syncClock);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", syncClock);
      window.removeEventListener("focus", syncClock);
    };
  }, [running, startedAt, seconds, lineup, setMinutes]);

  const toggleClock = () =>
    setRunning((current) => {
      const next = !current;
      if (next) {
        setStartedAt(Date.now() - seconds * 1000);
        clockStartedAtRef.current = performance.now() - seconds * 1000;
      } else {
        setStartedAt(undefined);
        clockStartedAtRef.current = undefined;
      }
      return next;
    });

  return { seconds, setSeconds, running, setRunning, startedAt, setStartedAt, clockStartedAtRef, toggleClock };
}
