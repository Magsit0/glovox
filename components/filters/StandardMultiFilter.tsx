"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export type StandardFilterOption = {
  value: string;
  label: string;
  meta?: string;
  disabled?: boolean;
};

/**
 * Multi-selección estándar de los dashboards (docs/STYLE_DASHBOARD.md §
 * FILTER CONTROLS). Es el único componente de multi-selección del proyecto.
 *
 * Reglas (las mismas de lib/filters/facetas.ts):
 *   - Selección vacía = "Todos". No existe "ninguno".
 *   - "Limpiar" vacía SOLO este filtro; nunca toca a los demás.
 *   - `available` atenúa las opciones que no calzan con los otros filtros, sin
 *     quitarlas: un valor seleccionado que quedó incompatible sigue visible
 *     para poder desmarcarlo.
 */
type Props = {
  label: string;
  options: StandardFilterOption[];
  /** Vacío = "Todos" (sin filtro). */
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  /**
   * Valores compatibles con el resto de los filtros. Los que no están se
   * muestran atenuados. Ausente = todas las opciones disponibles.
   */
  available?: ReadonlySet<string>;
  allLabel?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  /** Optional scoped design tokens; existing dashboards keep their current styling. */
  skin?: Partial<Record<"label" | "indicator" | "trigger" | "chevron" | "popover" | "action" | "search" | "empty" | "option" | "checkbox" | "check" | "meta", string>>;
};

export default function StandardMultiFilter({
  label,
  options,
  selected,
  onChange,
  available,
  allLabel = "Todos",
  searchPlaceholder = "Buscar…",
  disabled = false,
  className = "",
  skin = {},
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Lo que estaba seleccionado al abrir sube al principio de la lista. Se fija
  // al abrir y no al marcar, para que las filas no salten bajo el cursor.
  const [pinned, setPinned] = useState<ReadonlySet<string>>(() => new Set());
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [close, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? options.filter((o) =>
          `${o.label} ${o.value} ${o.meta ?? ""}`.toLowerCase().includes(q),
        )
      : options;
    if (pinned.size === 0) return matches;
    return [
      ...matches.filter((o) => pinned.has(o.value)),
      ...matches.filter((o) => !pinned.has(o.value)),
    ];
  }, [options, pinned, query]);

  const triggerText = useMemo(() => {
    if (selected.size === 0) return allLabel;
    if (selected.size === 1) {
      const value = Array.from(selected)[0];
      return options.find((o) => o.value === value)?.label ?? value;
    }
    return `${selected.size} seleccionados`;
  }, [allLabel, options, selected]);

  function toggle(value: string) {
    const next = new Set(selected);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    onChange(next);
  }

  function selectVisible() {
    const next = new Set(selected);
    for (const opt of filteredOptions) {
      if (!opt.disabled) next.add(opt.value);
    }
    onChange(next);
  }

  function clear() {
    onChange(new Set());
  }

  return (
    <div ref={ref} className={`flex flex-col gap-1.5 ${className}`}>
      <span className={skin.label ?? "font-sans text-xs text-[var(--ink-muted)]"}>
        {label}
        {selected.size > 0 && (
          <span className={skin.indicator ?? "ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#9F99F8] align-middle"} />
        )}
      </span>
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            if (disabled) return;
            if (open) close();
            else {
              setPinned(new Set(selected));
              setOpen(true);
            }
          }}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${label}: ${triggerText}`}
          className={skin.trigger ?? "flex w-full min-w-[200px] items-center justify-between gap-2 rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-3 py-2 text-left font-sans text-sm text-[var(--ink)] transition-colors hover:border-[var(--ink)] focus:border-[#9F99F8] focus:outline-none focus:ring-1 focus:ring-[#9F99F8] disabled:cursor-not-allowed disabled:opacity-60"}
        >
          <span className="truncate">{triggerText}</span>
          <ChevronDown className={skin.chevron ?? "h-4 w-4 shrink-0 text-[var(--ink-subtle)]"} />
        </button>

        {open && !disabled && (
          <div className={skin.popover ?? "absolute left-0 top-[calc(100%+4px)] z-40 flex w-[280px] max-w-[90vw] flex-col gap-2 rounded-lg border border-[var(--divider)] bg-[var(--surface)] p-2 shadow-md"}>
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={selectVisible}
                disabled={filteredOptions.every((o) => o.disabled)}
                className={skin.action ?? "font-sans text-xs text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"}
              >
                {query.trim() ? "Seleccionar visibles" : "Seleccionar todos"}
              </button>
              <button
                type="button"
                onClick={clear}
                disabled={selected.size === 0}
                className={skin.action ?? "font-sans text-xs text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"}
              >
                Limpiar
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]" />
              <input
                ref={inputRef}
                type="search"
                aria-label={`Buscar ${label.toLowerCase()}`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className={skin.search ?? "w-full rounded-lg border border-[var(--divider)] bg-[var(--surface)] py-1.5 pl-8 pr-2 font-sans text-sm text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:border-[#9F99F8] focus:outline-none focus:ring-1 focus:ring-[#9F99F8]"}
              />
            </div>
            <div role="listbox" aria-multiselectable className="max-h-[260px] overflow-auto">
              {options.length === 0 ? (
                <div className={skin.empty ?? "px-3 py-2 font-sans text-sm text-[var(--ink-subtle)]"}>
                  Sin opciones
                </div>
              ) : filteredOptions.length === 0 ? (
                <div className={skin.empty ?? "px-3 py-2 font-sans text-sm text-[var(--ink-subtle)]"}>
                  Sin coincidencias
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const checked = selected.has(opt.value);
                  const unavailable = available ? !available.has(opt.value) : false;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={checked}
                      disabled={opt.disabled}
                      onClick={() => toggle(opt.value)}
                      title={unavailable ? "Sin datos con los otros filtros" : undefined}
                      className={skin.option ?? `flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-sans text-sm transition-colors ${
                        checked
                          ? "bg-[var(--purple-tint)] font-medium text-[#9F99F8]"
                          : "text-[var(--ink)] hover:bg-[var(--surface-alt)]"
                      } ${unavailable ? "opacity-50" : ""} disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <span
                        aria-hidden
                        data-checked={checked}
                        className={skin.checkbox ?? `flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          checked
                            ? "border-[#9F99F8] bg-[#9F99F8]"
                            : "border-[var(--divider)] bg-[var(--surface)]"
                        }`}
                      >
                        {checked && <Check className={skin.check ?? "h-3 w-3 text-white"} strokeWidth={3} />}
                      </span>
                      <span
                        className="min-w-0 flex-1 truncate"
                        title={unavailable ? undefined : opt.label}
                      >
                        {opt.label}
                      </span>
                      {opt.meta && (
                        <span className={skin.meta ?? "shrink-0 font-sans text-xs text-[var(--ink-subtle)]"}>
                          {opt.meta}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
