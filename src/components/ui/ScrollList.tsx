"use client";

import { Children, useLayoutEffect, useRef, useState, type HTMLAttributes, type Ref } from "react";

import { cn } from "@/lib/utils/cn";

/** Shows a sliver of the next row, so it is clear there is more to scroll to. */
const PEEK = 20;
/** However tall the rows are, the box never takes more of the screen than this. */
const VIEWPORT_CAP = "75dvh";

/**
 * A list that stops growing. The first `rows` items show in full and the rest scroll inside the
 * box. Heights are measured, so it fits rows of any size and follows a row that opens or wraps.
 * Use it for every list whose length depends on data; each direct child counts as one row.
 */
export function ScrollList({
  as: Tag = "ul",
  rows = 8,
  label,
  className,
  children,
  ...rest
}: {
  as?: "ul" | "ol" | "div";
  rows?: number;
  /** Names the box for screen readers once it can be scrolled with the keyboard. */
  label: string;
} & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<{ scrolls: boolean; height: number | null }>(() => ({
    scrolls: Children.count(children) > rows,
    height: null,
  }));

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const first = element.children[0] as HTMLElement | undefined;
      const last = element.children[rows - 1] as HTMLElement | undefined;
      const scrolls = element.children.length > rows;
      // Zero while the list sits in a closed <details>; the observer measures again when it opens.
      const span = scrolls && first && last ? last.offsetTop + last.offsetHeight - first.offsetTop : 0;
      const height = span > 0 ? span + PEEK : null;
      setBox((current) => (current.scrolls === scrolls && current.height === height ? current : { scrolls, height }));
    };

    measure();
    const observer = new ResizeObserver(measure);
    for (const child of Array.from(element.children).slice(0, rows)) observer.observe(child);
    return () => observer.disconnect();
  }, [children, rows]);

  return (
    <Tag
      {...rest}
      ref={ref as Ref<never>}
      className={cn(className, box.scrolls && "scroll-list overflow-y-auto")}
      style={box.scrolls ? { maxHeight: box.height ? `min(${box.height}px, ${VIEWPORT_CAP})` : VIEWPORT_CAP } : undefined}
      tabIndex={box.scrolls ? 0 : undefined}
      role={Tag === "div" && box.scrolls ? "group" : undefined}
      aria-label={box.scrolls || Tag !== "div" ? label : undefined}
    >
      {children}
    </Tag>
  );
}
