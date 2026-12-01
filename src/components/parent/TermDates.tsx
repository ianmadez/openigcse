"use client";

import { DateField } from "@/components/ui/DateField";
import { Select } from "@/components/ui/Select";
import { termEndFrom, termWeeks, weekNumberOf, weekStartOf } from "@/lib/planning/autoWeek";
import { formatDmy } from "@/lib/utils/dmy";

/**
 * A term as a parent thinks about it: when it starts and how many weeks it runs. The last day
 * and the Mondays of the exam weeks are worked out here, so nobody counts weeks in their head.
 */

export type TermDatesValue = { startsOn: string; endsOn: string; midtermWeekStart: string; finalWeekStart: string };

const WEEK_CHOICES = Array.from({ length: 15 }, (_, index) => index + 4);
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

function dayLabel(iso: string) {
  return iso ? `${weekday.format(new Date(`${iso}T00:00:00Z`))} ${formatDmy(iso)}` : "";
}

export function TermDates({
  value,
  onChange,
  names,
}: {
  value: TermDatesValue;
  onChange: (next: TermDatesValue) => void;
  /** Field names, when the dates post with a plain form. */
  names?: { startsOn: string; endsOn: string; midtermWeekStart?: string; finalWeekStart?: string };
}) {
  const weeks = termWeeks(value.startsOn, value.endsOn) || 12;
  const midWeek = weekNumberOf(value.startsOn, value.midtermWeekStart);
  const finalWeek = weekNumberOf(value.startsOn, value.finalWeekStart);

  const setStart = (startsOn: string) => {
    if (!startsOn) return onChange({ ...value, startsOn });
    onChange({
      startsOn,
      endsOn: termEndFrom(startsOn, weeks),
      midtermWeekStart: midWeek ? weekStartOf(startsOn, Math.min(midWeek, weeks)) : "",
      finalWeekStart: finalWeek ? weekStartOf(startsOn, Math.min(finalWeek, weeks)) : "",
    });
  };

  const setWeeks = (count: number) => {
    if (!value.startsOn) return;
    onChange({
      ...value,
      endsOn: termEndFrom(value.startsOn, count),
      midtermWeekStart: midWeek ? weekStartOf(value.startsOn, Math.min(midWeek, count)) : "",
      finalWeekStart: finalWeek ? weekStartOf(value.startsOn, Math.min(finalWeek === weeks ? count : finalWeek, count)) : "",
    });
  };

  const weekOptions = Array.from({ length: weeks }, (_, index) => index + 1);

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {names && (
        <>
          <input type="hidden" name={names.endsOn} value={value.endsOn} />
          {names.midtermWeekStart && <input type="hidden" name={names.midtermWeekStart} value={value.midtermWeekStart} />}
          {names.finalWeekStart && <input type="hidden" name={names.finalWeekStart} value={value.finalWeekStart} />}
        </>
      )}
      <label className="block">
        <span className="block text-caption text-muted">First day</span>
        <DateField name={names?.startsOn} value={value.startsOn} required onChange={(event) => setStart(event.target.value)} className="mt-1" />
      </label>
      <label className="block">
        <span className="block text-caption text-muted">How long</span>
        <Select
          value={String(weeks)}
          disabled={!value.startsOn}
          onChange={(event) => setWeeks(Number(event.target.value))}
          className="mt-1"
        >
          {WEEK_CHOICES.map((count) => (
            <option key={count} value={count}>
              {count} weeks
            </option>
          ))}
        </Select>
      </label>
      <p className="text-caption text-secondary sm:col-span-2">
        {value.startsOn && value.endsOn ? `Runs ${dayLabel(value.startsOn)} to ${dayLabel(value.endsOn)}.` : "Pick the first day."}
      </p>
      <label className="block">
        <span className="block text-caption text-muted">Mid-term exams</span>
        <Select
          value={midWeek ? String(midWeek) : ""}
          disabled={!value.startsOn}
          onChange={(event) =>
            onChange({ ...value, midtermWeekStart: event.target.value ? weekStartOf(value.startsOn, Number(event.target.value)) : "" })
          }
          className="mt-1"
        >
          <option value="">None this term</option>
          {weekOptions.map((week) => (
            <option key={week} value={week}>
              Week {week} (from {formatDmy(weekStartOf(value.startsOn || "2000-01-03", week))})
            </option>
          ))}
        </Select>
      </label>
      <label className="block">
        <span className="block text-caption text-muted">End-of-term exams</span>
        <Select
          value={finalWeek ? String(finalWeek) : ""}
          disabled={!value.startsOn}
          onChange={(event) =>
            onChange({ ...value, finalWeekStart: event.target.value ? weekStartOf(value.startsOn, Number(event.target.value)) : "" })
          }
          className="mt-1"
        >
          <option value="">None this term</option>
          {weekOptions.map((week) => (
            <option key={week} value={week}>
              Week {week}
              {week === weeks ? " (last week)" : ""} (from {formatDmy(weekStartOf(value.startsOn || "2000-01-03", week))})
            </option>
          ))}
        </Select>
      </label>
    </div>
  );
}
