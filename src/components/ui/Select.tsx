"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils/cn";

/**
 * A styled drop-in for `<select>`. It takes the same `<option>` children, `name`, `value` or
 * `defaultValue` and `onChange`, so a form swaps one tag for the other. A hidden input carries the
 * value for plain form posts, long lists get a filter box, and the keyboard works as it does on a
 * native select (arrows, Home/End, Enter, Escape, type-ahead).
 */

type Option = { value: string; label: string; disabled: boolean };

type ChangeEvent = { target: { value: string; name?: string }; currentTarget: { value: string } };

export type SelectProps = {
  name?: string;
  id?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: ChangeEvent) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  children?: ReactNode;
  "aria-label"?: string;
  "aria-describedby"?: string;
  title?: string;
};

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

function optionsFrom(children: ReactNode): Option[] {
  const list: Option[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>;
    if (element.type === "option") {
      const label = textOf(element.props.children);
      list.push({
        value: element.props.value === undefined ? label : String(element.props.value),
        label,
        disabled: Boolean(element.props.disabled),
      });
    } else if (element.props.children) {
      list.push(...optionsFrom(element.props.children));
    }
  });
  return list;
}

export function Select({
  name,
  id,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  className,
  children,
  title,
  ...aria
}: SelectProps) {
  const options = useMemo(() => optionsFrom(children), [children]);
  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? options.find((option) => !option.disabled)?.value ?? ""));
  const current = controlled ? String(value) : inner;
  const selected = options.find((option) => option.value === current) ?? null;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [filter, setFilter] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const searchable = options.length > 12;

  const visible = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return query ? options.filter((option) => option.label.toLowerCase().includes(query)) : options;
  }, [filter, options]);

  // An uncontrolled select whose options arrive later still shows a real value.
  useEffect(() => {
    if (!controlled && !options.some((option) => option.value === inner) && options[0] && defaultValue === undefined) {
      setInner(options[0].value);
    }
  }, [controlled, defaultValue, inner, options]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (option: Option) => {
    if (option.disabled) return;
    if (!controlled) setInner(option.value);
    setOpen(false);
    setFilter("");
    button.current?.focus();
    if (option.value !== current) {
      onChange?.({ target: { value: option.value, name }, currentTarget: { value: option.value } });
    }
  };

  const show = () => {
    if (disabled) return;
    setFilter("");
    setActive(Math.max(0, options.findIndex((option) => option.value === current)));
    setOpen(true);
  };

  const step = (from: number, delta: number) => {
    if (visible.length === 0) return 0;
    let index = from;
    for (let tries = 0; tries < visible.length; tries += 1) {
      index = Math.min(visible.length - 1, Math.max(0, index + delta));
      if (!visible[index]?.disabled) return index;
    }
    return from;
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      button.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => step(index, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => step(index, -1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(step(-1, 1));
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(step(visible.length, -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = visible[active];
      if (option) choose(option);
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if (!searchable && event.key.length === 1) {
      const now = Date.now();
      typed.current = { text: now - typed.current.at < 700 ? typed.current.text + event.key.toLowerCase() : event.key.toLowerCase(), at: now };
      const hit = visible.findIndex((option) => option.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <div ref={root} className="relative" onKeyDown={onKey}>
      {name && <input type="hidden" name={name} value={current} required={required} />}
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={aria["aria-label"]}
        aria-describedby={aria["aria-describedby"]}
        title={title}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        className={cn(
          "field flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted")}>{selected?.label || "Choose"}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none", open && "rotate-180")}
          strokeWidth={2}
        />
      </button>

      {open && (
        <div
          // Inside a <label>, a click on a plain option would be forwarded to the button and reopen the list.
          onClick={(event) => event.preventDefault()}
          className="absolute left-0 right-0 z-50 mt-1 min-w-[12rem] overflow-hidden rounded-panel border border-subtle bg-card shadow-lg">
          {searchable && (
            <div className="relative border-b border-subtle p-1.5">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" strokeWidth={2} />
              <input
                autoFocus
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setActive(0);
                }}
                aria-label="Filter the list"
                aria-controls={listId}
                aria-activedescendant={visible[active] ? `${listId}-${active}` : undefined}
                className="field py-1.5 pl-8 text-[0.875rem]"
                placeholder="Type to filter"
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={-1}
            className="scroll-contain max-h-64 overflow-y-auto p-1"
            aria-activedescendant={visible[active] ? `${listId}-${active}` : undefined}
          >
            {visible.length === 0 && <li className="px-3 py-2 text-caption text-muted">Nothing matches.</li>}
            {visible.map((option, index) => {
              const isSelected = option.value === current;
              return (
                <li
                  key={`${option.value}-${index}`}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  onPointerEnter={() => setActive(index)}
                  onClick={() => choose(option)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[0.875rem] text-primary",
                    index === active && "bg-sunken",
                    isSelected && "font-medium text-accent-text",
                    option.disabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  <span className="min-w-0 flex-1">{option.label}</span>
                  {isSelected && <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.2} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
