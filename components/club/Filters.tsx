"use client";

import { useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { useRouter } from "@/lib/use-router";
import { SlidersHorizontal } from "lucide-react";
import StandardMultiFilter from "@/components/filters/StandardMultiFilter";
import FilterConflictNotice from "@/components/filters/FilterConflictNotice";
import { disponibles, opcionesVisibles, enConflicto, type Faceta } from "@/lib/filters/facetas";
import { filterQuery } from "@/lib/club/filters";
import type { ClubReport } from "@/lib/club/types";
import s from "./theme.module.css";

const countryName = (value: string) => ({ CL: "Chile", PE: "Perú", BR: "Brasil", AR: "Argentina", UNKNOWN: "Sin clasificar" })[value] ?? value;
const facets: Faceta<ClubReport["options"]["facets"][number]>[] = [
  { key: "countries", valores: row => row.country },
  { key: "events", valores: row => row.event },
  { key: "memberCountries", valores: row => row.memberCountry },
];
const labels: Record<string, string> = { countries: "País del evento", events: "Eventos", memberCountries: "País del socio" };
const skin = { label: s.small, indicator: s.filterIndicator, trigger: s.filterTrigger, chevron: s.filterChevron, popover: s.filterPopover, action: s.textButton, search: s.filterSearch, empty: s.empty, option: s.filterOption, checkbox: s.filterCheckbox, check: s.filterCheck, meta: s.small };

export default function Filters({ report, members = false, fixedEvent = false }: { report: Pick<ClubReport, "filters" | "options">; members?: boolean; fixedEvent?: boolean }) {
  const { filters: f, options } = report;
  const [period, setPeriod] = useState(f.preset), [from, setFrom] = useState(f.from), [to, setTo] = useState(f.to);
  const [countries, setCountries] = useState(f.countries), [events, setEvents] = useState(f.events), [memberCountries, setMemberCountries] = useState(f.memberCountries);
  const [currency, setCurrency] = useState(f.currency);
  const [pending, startTransition] = useTransition();
  const router = useRouter(), pathname = usePathname();
  const selected = { countries: new Set(countries), events: new Set(events), memberCountries: new Set(memberCountries) };
  const available = disponibles(options.facets, facets, selected);
  available.memberCountries = new Set(options.memberCountries);
  const setters = { countries: setCountries, events: setEvents, memberCountries: setMemberCountries };
  const choose = (key: keyof typeof selected, choices: { value: string; label: string }[]) => {
    const byId = new Map(choices.map(o => [o.value, o]));
    return <StandardMultiFilter label={labels[key]} skin={skin} className={s.field}
      options={opcionesVisibles(byId.keys(), available[key], selected[key]).map(value => byId.get(value) ?? { value, label: value })}
      selected={selected[key]} available={available[key]} onChange={next => setters[key]([...next])} />;
  };
  const conflicts = enConflicto(options.facets, facets, selected).filter(key => key !== "memberCountries" && !(key === "countries" && f.lockedCountry) && !(key === "events" && fixedEvent));
  return <form className={s.filters} aria-label="Filtros del Club" onSubmit={e => { e.preventDefault(); startTransition(() => router.push(pathname + filterQuery({ ...f, preset: period, from, to, countries, events, memberCountries, currency, page: 1 }, { page: null }))); }}>
    <label className={s.field}>Período<select className={s.control} value={period} onChange={e => setPeriod(e.target.value)}><option value="month">Este mes</option><option value="previous">Mes anterior</option><option value="90d">Últimos 90 días</option><option value="year">Este año</option><option value="custom">Elegir fechas</option></select></label>
    {period === "custom" && <><label className={s.field}>Desde<input type="date" className={s.control} value={from} max={to} required onChange={e => setFrom(e.target.value)} /></label><label className={s.field}>Hasta<input type="date" className={s.control} value={to} min={from} required onChange={e => setTo(e.target.value)} /></label></>}
    {f.lockedCountry ? <div className={s.field}><span>País del evento</span><span className={s.control}>{countryName(f.lockedCountry)}</span></div> : choose("countries", options.countries.map(c => ({ value: c, label: countryName(c) })))}
    {!fixedEvent && choose("events", options.events)}
    {(members || memberCountries.length > 0) && choose("memberCountries", options.memberCountries.map(c => ({ value: c, label: countryName(c) })))}
    <label className={s.field}>Moneda<select className={s.control} value={currency} onChange={e => setCurrency(e.target.value)}><option value="">Todas, separadas</option><option value="CLP">CLP · Peso chileno</option><option value="PEN">PEN · Sol peruano</option><option value="BRL">BRL · Real brasileño</option><option value="ARS">ARS · Peso argentino</option></select></label>
    <button className={s.button} disabled={pending}><SlidersHorizontal size={14} />{pending ? "Aplicando…" : "Aplicar"}</button>
    <button className={s.textButton} type="button" onClick={() => startTransition(() => router.push(pathname))}>Limpiar</button>
    {conflicts.length > 0 && <div className={s.filterConflict}><FilterConflictNotice conflicts={conflicts.map(key => ({ key, label: labels[key] }))} onClear={key => setters[key as keyof typeof setters]([])} /></div>}
  </form>;
}
