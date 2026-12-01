"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";

import { BodyPortal } from "@/components/live/BodyPortal";

const KEY = "openigcse-lock-in";

function read() {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function write(on: boolean) {
  try {
    if (on) window.sessionStorage.setItem(KEY, "1");
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Lock in still works for this page without storage.
  }
}

/**
 * Soft lock for a study device without a kiosk (Windows Home): full screen, and a blocking
 * screen when the learner comes back after switching away. The heartbeat tells the parent.
 */
export function LockIn() {
  const [locked, setLocked] = useState(false);
  const [left, setLeft] = useState(false);

  useEffect(() => {
    if (read()) {
      setLocked(true);
      if (!document.fullscreenElement) setLeft(true);
    }
  }, []);

  useEffect(() => {
    if (!locked) return;
    const onAway = () => {
      if (document.visibilityState === "hidden" || !document.fullscreenElement) setLeft(true);
    };
    document.addEventListener("visibilitychange", onAway);
    document.addEventListener("fullscreenchange", onAway);
    window.addEventListener("blur", onAway);
    return () => {
      document.removeEventListener("visibilitychange", onAway);
      document.removeEventListener("fullscreenchange", onAway);
      window.removeEventListener("blur", onAway);
    };
  }, [locked]);

  const enter = async () => {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {
      // Some browsers refuse full screen; the alert to the parent still works.
    }
    write(true);
    setLocked(true);
    setLeft(false);
  };

  if (locked && !left) return null;

  return (
    <>
      {!locked && (
        <button type="button" onClick={enter} className="btn-secondary pressable px-2.5 py-1.5 text-[0.8125rem] sm:px-3" aria-label="Lock in">
          <Lock aria-hidden="true" className="size-4" strokeWidth={2} />
          <span className="hidden min-[400px]:inline">Lock in</span>
        </button>
      )}
      {left && (
        <BodyPortal>
          <div role="alertdialog" aria-modal="true" aria-labelledby="lockin-title" className="fixed inset-0 z-50 flex items-center justify-center bg-page p-6">
            <div className="max-w-sm text-center">
              <Lock aria-hidden="true" className="mx-auto size-10 text-accent" strokeWidth={1.75} />
              <h2 id="lockin-title" className="mt-4 text-xl font-semibold text-primary">You left the lesson</h2>
              <p className="mt-2 text-secondary">Your parent has been told. Go back in to carry on.</p>
              <button type="button" onClick={enter} className="btn-primary pressable mt-6 w-full justify-center">
                Back to work
              </button>
            </div>
          </div>
        </BodyPortal>
      )}
    </>
  );
}
