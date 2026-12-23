"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { Pause, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { logLessonTimeAction } from "@/app/(student)/learning-actions";
import { useOfflineWrites } from "@/components/student/OfflineWrites";
import { reportStudyState } from "@/lib/live/studyState";
import { cn } from "@/lib/utils/cn";
import { ActionButton } from "@/components/ui/Button";

type StudyTimerProps = {
  objectiveCode: string;
  plannedMinutes: number;
  onRecorded?: (minutes: number) => void;
};

function format(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/**
 * Counts real study time and records it as an Exposure_Lesson event on the learner's session. Pausing does not reset the elapsed count.
 */
export function StudyTimer({ objectiveCode, plannedMinutes, onRecorded }: StudyTimerProps) {
  const [running, setRunning] = useState(false);
  const offline = useOfflineWrites();
  const [saving, setSaving] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [saved, setSaved] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef<Date | null>(null);

  useEffect(() => {
    reportStudyState(`timer:${objectiveCode}`, { timerRunning: running, itemId: null });
    return () => reportStudyState(`timer:${objectiveCode}`, null);
  }, [running, objectiveCode]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const start = () => {
    startedAt.current = startedAt.current ?? new Date();
    setMessage(null);
    setError(null);
    setRunning(true);
  };

  const finish = async () => {
    if (saving) return;
    setSaving(true);
    setRunning(false);
    const minutes = Math.max(1, Math.round(seconds / 60));

    // A refused save keeps the time on the clock so the learner can try again; nothing is
    // claimed as saved unless Postgres accepted it.
    const result = await offline
      .run("logTime", { objectiveCode, minutes }, () => logLessonTimeAction({ objectiveCode, minutes }))
      .finally(() => setSaving(false));
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setMessage(result.queued ? "Held on this device; it is saved when the connection returns." : "Saved to your learning record.");
    setSaved(minutes);
    setSeconds(0);
    startedAt.current = null;
    onRecorded?.(minutes);
  };

  const ratio = Math.min(100, Math.round((seconds / 60 / plannedMinutes) * 100));

  return (
    <div className="rounded-panel border border-subtle bg-sunken p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-caption text-muted">Study timer</p>
          <p className="text-title font-semibold text-primary tabular">{format(seconds)}</p>
        </div>

        <div className="flex items-center gap-2">
          {!running ? (
            <button type="button" onClick={start} className="btn-secondary pressable">
              <Play aria-hidden="true" className="size-4" strokeWidth={2} />
              {seconds === 0 ? "Start" : "Resume"}
            </button>
          ) : (
            <button type="button" onClick={() => setRunning(false)} className="btn-secondary pressable">
              <Pause aria-hidden="true" className="size-4" strokeWidth={2} />
              Pause
            </button>
          )}
          <ActionButton
            type="button"
            onClick={finish}
            pending={saving}
            disabled={seconds === 0}
            pendingLabel="Saving"
            icon={<Square aria-hidden="true" className="size-3.5" strokeWidth={2.4} />}
          >
            Finish
          </ActionButton>
        </div>
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-inset">
        <div className={cn("h-full rounded-full bg-accent")} style={{ width: `${ratio}%` }} />
      </div>

      <p className="mt-1.5 text-caption text-muted" aria-live="polite">
        {error ? <><ErrorLine prefix="Not saved: " message={error} /> Press Finish again to retry.</> : message ??
          (saved
            ? `${saved} minutes recorded. Planned block: ${plannedMinutes} minutes.`
            : `Planned block: ${plannedMinutes} minutes.`)}
      </p>
    </div>
  );
}
