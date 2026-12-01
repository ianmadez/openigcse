"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils/cn";
import { formatDmy, parseDmy } from "@/lib/utils/dmy";

/**
 * A drop-in for `<input type="date">` that reads and writes DD/MM/YYYY on screen and ISO
 * (YYYY-MM-DD) underneath, so server actions and form posts are unchanged. Type the date or
 * pick it from the calendar; weeks start on Monday.
 */

type ChangeEvent = { target: { value: string; name?: string }; currentTarget: { value: string } };

export type DateFieldProps = {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (event: ChangeEvent) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayIso() {
  const now = new Date();
  return iso(now.getFullYear(), now.getMonth(), now.getDate());
}

export function DateField({ name, id, value, defaultValue, onChange, min, max, required, disabled, className, ...aria }: DateFieldProps) {
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? "");
  const current = controlled ? value : inner;
  const [text, setText] = useState(formatDmy(current));
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const base = current || todayIso();
    return { year: Number(base.slice(0, 4)), month: Number(base.slice(5, 7)) - 1 };
  });
  const [invalid, setInvalid] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const autoId = useId();
  const fieldId = id ?? autoId;

  useEffect(() => {
    setText(formatDmy(current));
    setInvalid(false);
  }, [current]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const commit = (next: string) => {
    if (!controlled) setInner(next);
    setText(formatDmy(next));
    setInvalid(false);
    if (next !== current) onChange?.({ target: { value: next, name }, currentTarget: { value: next } });
  };

  const outside = (date: string) => Boolean((min && date < min) || (max && date > max));

  const readText = () => {
    if (!text.trim()) {
      commit("");
      return;
    }
    const parsed = parseDmy(text);
    if (!parsed || outside(parsed)) {
      setInvalid(true);
      return;
    }
    commit(parsed);
    setView({ year: Number(parsed.slice(0, 4)), month: Number(parsed.slice(5, 7)) - 1 });
  };

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(view.year, view.month, 1));
    const lead = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
    return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];
  }, [view]);

  const shift = (delta: number) =>
    setView(({ year, month }) => {
      const next = month + delta;
      return { year: year + Math.floor(next / 12), month: ((next % 12) + 12) % 12 };
    });

  const today = todayIso();

  return (
    <div ref={root} className="relative">
      {name && <input type="hidden" name={name} value={current} required={required} />}
      <div className={cn("relative", className?.replace(/\bfield\b/g, ""))}>
        <input
          id={fieldId}
          value={text}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
          onBlur={readText}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              readText();
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          inputMode="numeric"
          placeholder="DD/MM/YYYY"
          aria-label={aria["aria-label"]}
          aria-invalid={invalid || undefined}
          className={cn("field pr-10 tabular", invalid && "border-danger")}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((value) => !value)}
          className="absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-primary"
          aria-label="Open the calendar"
          aria-expanded={open}
        >
          <CalendarDays aria-hidden="true" className="size-4" strokeWidth={2} />
        </button>
      </div>
      {invalid && <p className="mt-1 text-caption text-danger-text">Use DD/MM/YYYY{min || max ? " inside the allowed dates" : ""}.</p>}

      {open && (
        <div
          role="dialog"
          aria-label="Choose a date"
          className="absolute left-0 z-50 mt-1 w-[17.5rem] rounded-panel border border-subtle bg-card p-3 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button type="button" onClick={() => shift(-1)} className="icon-btn size-8" aria-label="Previous month">
              <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={2} />
            </button>
            <p className="text-[0.875rem] font-semibold text-primary" aria-live="polite">
              {MONTHS[view.month]} {view.year}
            </p>
            <button type="button" onClick={() => shift(1)} className="icon-btn size-8" aria-label="Next month">
              <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAYS.map((day) => (
              <span key={day} className="py-1 text-[0.6875rem] font-medium text-muted">
                {day}
              </span>
            ))}
            {cells.map((day, index) => {
              if (day === null) return <span key={`blank-${index}`} />;
              const date = iso(view.year, view.month, day);
              const blocked = outside(date);
              return (
                <button
                  key={date}
                  type="button"
                  disabled={blocked}
                  onClick={() => {
                    commit(date);
                    setOpen(false);
                  }}
                  aria-label={formatDmy(date)}
                  aria-pressed={date === current}
                  className={cn(
                    "tabular h-8 rounded-md text-[0.8125rem]",
                    date === current
                      ? "bg-accent font-semibold text-on-accent"
                      : date === today
                        ? "border border-accent-line text-accent-text"
                        : "text-primary hover:bg-sunken",
                    blocked && "cursor-not-allowed opacity-35",
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between">
            <button
              type="button"
              className="btn-ghost pressable"
              onClick={() => {
                if (!outside(today)) {
                  commit(today);
                  setOpen(false);
                }
              }}
            >
              Today
            </button>
            {!required && current && (
              <button
                type="button"
                className="btn-ghost pressable"
                onClick={() => {
                  commit("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
