import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ArrowRight, ArrowUpDown, Download, Info, Ticket, Users, UserPlus, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { filterQuery } from "@/lib/club/filters";
import type { ClubReport, Money } from "@/lib/club/types";
import Filters from "./Filters";
import Evolution from "./Evolution";
import s from "./theme.module.css";

export const number = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 0 });
const date = (value: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Santiago" }).format(new Date(value.length === 10 ? `${value}T12:00:00Z` : value));
const updated = (value: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago" }).format(new Date(value));
const instagram = (value: string) => /(?:https?:\/\/)?(?:www\.)?instagram\.com\/([\w.]+)/i.exec(value)?.[1] ?? value.replace(/^@/, "");
const percent = (part: number, total: number) => total ? `${(part / total * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 })}%` : "—";
export function Amounts({ money, empty = "—" }: { money: Money; empty?: string }) {
  const entries = Object.entries(money).filter(([c]) => c !== "UNKNOWN");
  const unknown = Object.hasOwn(money, "UNKNOWN");
  return <>{entries.length ? entries.map(([currency, amount], i) => <span key={currency} className={s.number} style={{ display: "block", fontSize: i ? "0.68em" : undefined }}>{currency === "CLP" ? "$" : ""}{new Intl.NumberFormat("es-CL", { minimumFractionDigits: currency === "CLP" ? 0 : 2, maximumFractionDigits: currency === "CLP" ? 0 : 2 }).format(amount)} <span className={s.small}>{currency}</span></span>) : !unknown ? empty : null}{unknown && <span className={s.small} style={{ display: "block" }}>Sin moneda identificada</span>}</>;
}
function Delta({ value, previous, comparable }: { value: number; previous: number; comparable: boolean }) {
  if (!comparable) return <span className={s.small}>Período parcial · sin comparación</span>;
  if (!previous) return <span className={s.small}>Sin base comparable</span>;
  const diff = (value - previous) / previous * 100;
  return <span className={diff >= 0 ? s.positive : s.negative} style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>{diff >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(diff).toLocaleString("es-CL", { maximumFractionDigits: 1 })}% <span className={s.muted}>vs. período anterior</span></span>;
}
function Kpi({ label, value, icon, note }: { label: string; value: ReactNode; icon?: ReactNode; note: ReactNode }) {
  return <article className={s.kpi}><div className={s.kpiTop}><span>{label}</span>{icon}</div><div className={s.figure}>{value}</div><div className={s.kpiNote}>{note}</div></article>;
}
export function Freshness({ report: r }: { report: ClubReport }) {
  return <div className={`${s.coverage} ${s.freshness}`}><span>{date(r.filters.from)} al {date(r.filters.to)}{r.filters.preset === "month" ? " · mes en curso" : ""}</span>
    <span className={`${s.status} ${r.stale || r.sourceError ? s.warning : ""}`}><span className={s.dot} />{r.source === "local" ? "Vista local · " : ""}Socios: {updated(r.extractedAt)} · Ventas: {updated(r.ticketTableModifiedAt)}{r.stale || r.sourceError ? " · última carga disponible" : ""}</span></div>;
}
function Coverage({ report: r }: { report: ClubReport }) {
  return <div className={s.panelBody}><div className={s.coverage}><span>Ventas con socio identificado</span><strong className={s.number}>{percent(r.summary.attributed, r.summary.tickets)}</strong></div>
    <div className={s.coverageTrack}><div className={s.coverageFill} style={{ width: `${r.summary.tickets ? r.summary.attributed / r.summary.tickets * 100 : 0}%` }} /></div>
    <p className={s.kpiNote}>{number(r.summary.attributed)} de {number(r.summary.tickets)} tickets · {number(r.summary.unresolved)} sin socio identificado.</p></div>;
}
function Definitions({ report: r }: { report: ClubReport }) {
  return <details className={s.footer}><summary>Cómo leer estos datos</summary>
    <p>Ventas generadas: incluye cargo por servicio, tickets devueltos y ventas del equipo. Excluye cortesías y transacciones de prueba. Los montos se muestran en su moneda original. Las ventas generadas no equivalen a ingresos del Club.</p>
    <p>Los tickets se cuentan por registro de venta, no por orden, comprador o asistente. El ranking reúne los códigos antiguos y nuevos de cada socio. Los empates por tickets comparten posición. Este ranking es analítico y no determina premios.</p>
    <p>Las fechas de ventas corresponden a la compra, en hora de Santiago. Comparación de períodos cerrados: {date(r.comparisonLabel.split(" — ")[0])} al {date(r.comparisonLabel.split(" — ")[1])}. Última venta disponible: {r.salesThrough ? date(r.salesThrough) : "sin dato"}.</p>
    <p>Altas y perfiles completados se filtran por país del socio cuando corresponde. El filtro de eventos no cambia esos totales. El padrón incluye las cuentas actuales, no todas las inscripciones que quedaron en el sistema antiguo.</p>
    {r.summary.refunds > 0 && <p>{number(r.summary.refunds)} tickets del período están marcados como devueltos.</p>}
    {r.summary.unclassifiedTickets > 0 && <p>{number(r.summary.unclassifiedTickets)} tickets no tienen país de evento identificado. Su monto no se suma a una moneda conocida.</p>}
    {r.summary.missingAmounts > 0 && <p>{number(r.summary.missingAmounts)} tickets tienen monto faltante. Los valores monetarios disponibles son parciales.</p>}
  </details>;
}
export function EventTable({ report: r, compact = false }: { report: ClubReport; compact?: boolean }) {
  const rows = compact ? [...r.events].sort((a, b) => b.tickets - a.tickets).slice(0, 5) : r.events;
  const heading = (label: string, sort: string) => compact ? label : <Link href={"/club/events" + filterQuery(r.filters, { eventSort: sort })}>{label} <ArrowUpDown size={11} style={{ display: "inline" }} /></Link>;
  return <div className={s.tableWrap}><table className={s.table}><thead><tr><th>Evento</th><th className={s.right}>{heading("Tickets Club", "tickets")}</th>{!compact && <><th className={s.right}>Total evento</th><th className={s.right}>{heading("Participación", "share")}</th><th className={s.right}>{heading("Vendedores", "sellers")}</th><th className={s.right}>Ventas generadas</th>{r.available.benefits && <th className={s.right}>{heading("Canjes", "redemptions")}</th>}</>}</tr></thead>
    <tbody>{rows.map(e => <tr key={e.id}><td><div className={s.name}><Link href={`/club/events/${encodeURIComponent(e.id)}${filterQuery(r.filters, { event: null, q: null, segment: null, page: null })}`}>{e.name}</Link></div><div className={s.small}>{e.date ? date(e.date) : "Sin fecha de catálogo"} · {e.country ?? "Sin clasificar"}{e.cancelled ? " · cancelado" : ""}</div></td><td className={s.right}>{number(e.tickets)}</td>{!compact && <><td className={s.right}>{number(e.allTickets)}</td><td className={s.right}>{percent(e.tickets, e.allTickets)}</td><td className={s.right}>{number(e.sellers)}</td><td className={s.right}><Amounts money={e.money} /></td>{r.available.benefits && <td className={s.right}>{e.redemptions == null ? "Sin dato" : number(e.redemptions)}</td>}</>}</tr>)}</tbody></table>{!rows.length && <div className={s.empty}>No hay eventos con actividad en esta selección. Prueba otro período.</div>}</div>;
}
export function SellerTable({ report: r, compact = false, base = "/club/sellers" }: { report: ClubReport; compact?: boolean; base?: string }) {
  const query = new URLSearchParams(filterQuery(r.filters).slice(1)); query.delete("q");
  return <section className={s.panel}>
    <div className={s.panelHeader}><div><h2>{r.filters.segment === "dormant" ? "Vendedores sin ventas recientes" : "Ranking de vendedores"}</h2><p className={s.subtitle}>Una persona, todos sus códigos.</p></div>{!compact && <a className={s.secondary} href={`/club/export${filterQuery(r.filters)}`} data-no-navigation-progress><Download size={14} />Exportar</a>}</div>
    {!compact && <div className={s.toolbar}>
      <form action={base} className={s.search}>{[...query].map(([name, value]) => <input type="hidden" name={name} value={name === "page" ? "1" : value} key={name} />)}<input type="search" name="q" className={s.control} defaultValue={r.filters.search} placeholder="Buscar socio, Instagram o código…" aria-label="Buscar vendedor" /><button type="submit" className={s.secondary}>Buscar</button></form>
      <span className={s.meta}>{number(r.sellerCount)} vendedores{r.filters.sort === "amount" ? ` · orden por monto en ${r.filters.currency}` : r.filters.sort === "lastSale" ? " · orden por última venta" : " · orden por tickets"}</span>
    </div>}
    <div className={s.tableWrap}><table className={s.table}><thead><tr><th>#</th><th>Socio</th>{!compact && <th>Códigos</th>}<th className={s.right}><Link href={base + filterQuery(r.filters, { sort: null, page: null })}>Tickets <ArrowUpDown size={11} style={{ display: "inline" }} /></Link></th>{!compact && <><th className={s.right}>{r.filters.currency ? <Link href={base + filterQuery(r.filters, { sort: "amount", page: null })}>Ventas <ArrowUpDown size={11} style={{ display: "inline" }} /></Link> : <span title="Elige una moneda para ordenar por monto">Ventas por moneda</span>}</th><th className={s.right}><Link href={base + filterQuery(r.filters, { sort: "lastSale", page: null })}>Última venta <ArrowUpDown size={11} style={{ display: "inline" }} /></Link></th></>}</tr></thead>
      <tbody>{r.sellers.slice(0, compact ? 5 : 25).map(row => <tr key={row.id}><td><span className={row.rank > 0 && row.rank <= 3 ? s.rankTop : s.rank}>{row.rank || "—"}</span></td><td><span className={s.name}>{row.name}</span><div className={s.small}>{row.country ?? "Sin país"}{row.instagram ? ` · @${instagram(row.instagram)}` : ""}{row.deleted ? " · cuenta dada de baja" : ""}</div></td>{!compact && <td><div className={s.codeList}>{row.codes.map(c => <span key={c} className={s.mono}>{c}</span>)}</div></td>}<td className={s.right}><strong>{number(row.tickets)}</strong></td>{!compact && <><td className={s.right}><Amounts money={row.money} /></td><td className={s.right}><span className={s.meta}>{date(row.lastSale)}</span></td></>}</tr>)}</tbody></table>
      {!r.sellers.length && <div className={s.empty}>No encontramos vendedores con estos filtros.</div>}
    </div>
    {!compact && <div className={s.pagination}><span className={s.meta}>Página {r.filters.page} de {r.pages}</span><div style={{ display: "flex", gap: 8 }}>{r.filters.page > 1 && <Link className={s.secondary} href={base + filterQuery(r.filters, { page: String(r.filters.page - 1) })}>Anterior</Link>}{r.filters.page < r.pages && <Link className={s.secondary} href={base + filterQuery(r.filters, { page: String(r.filters.page + 1) })}>Siguiente</Link>}</div></div>}
    <Coverage report={r} />
  </section>;
}
function Prime({ report: r }: { report: ClubReport }) {
  return <section className={s.panel} id="prime"><div className={s.panelHeader}><div><h2>Membresías <span className={s.primeBadge}>PRIME</span></h2>{r.available.payments && <p className={s.subtitle}>Cobertura al {date(r.prime.at)}. Cobros dentro del período seleccionado.</p>}</div></div>
    {!r.available.payments ? <div className={s.empty}>PRIME y pagos están pendientes de conexión.</div> : <><div className={s.primeGrid}>
      <div><p className={s.meta}>Socios con cobertura</p><p className={s.figure}>{number(r.prime.covered)}</p><p className={s.kpiNote}>{number(r.prime.monthly)} mensual · {number(r.prime.yearly)} anual</p></div>
      <div><p className={s.meta}>Ingreso mensual recurrente</p><div className={s.figure}><Amounts money={r.prime.mrr} empty="$0 CLP" /></div><p className={s.kpiNote}>Planes anuales divididos en 12</p></div>
      <div><p className={s.meta}>Cobros del período</p><div className={s.figure}><Amounts money={r.prime.cash} empty="$0 CLP" /></div><p className={s.kpiNote}>Pagos aprobados del Club</p></div>
      <div><p className={s.meta}>Pagos sin socio vinculado</p><p className={s.figure}>{number(r.prime.unlinked)}</p><p className={s.kpiNote}>Incluidos en cobros, fuera de cobertura</p></div>
    </div><div className={s.panelBody} style={{ paddingTop: 0 }}><p className={s.small}>Cobertura según pagos: 35 días para el plan mensual y 370 para el anual, siguiendo Números. {r.prime.inferred ? `${number(r.prime.inferred)} pagos del período tienen frecuencia inferida por monto. ` : ""}El historial de cambios de suscripción está disponible desde {r.historyFrom ? date(r.historyFrom) : "una fecha aún no verificada"}.</p></div></>}
  </section>;
}
export function Benefits({ report: r }: { report: ClubReport }) {
  if (!r.available.benefits) return <section className={s.panel}><div className={s.empty}>Puntos, canjes y beneficios están pendientes de conexión.</div></section>;
  return <><div className={s.kpis}>
    <Kpi label="Puntos entregados" value={number(r.benefits.issued)} note="Excluye saldos de migración y ajustes" />
    <Kpi label="Puntos canjeados netos" value={number(r.benefits.spent - r.benefits.refunded)} note={`${number(r.benefits.refunded)} puntos devueltos en el período`} />
    <Kpi label="Canjes realizados" value={number(r.benefits.redemptions)} note="Incluye beneficios de cero puntos" />
    <Kpi label="Validaciones observadas" value={number(r.benefits.validated)} note="Entre los canjes creados en el período" />
  </div><section className={s.panel}><div className={s.panelHeader}><div><h2>Uso de beneficios</h2><p className={s.subtitle}>Canjes creados en el período. Estado observado al cierre seleccionado.</p></div></div><div className={s.panelBody} /><div className={s.tableWrap}><table className={s.table}><thead><tr><th>Beneficio</th><th className={s.right}>Canjes</th><th className={s.right}>Devueltos</th><th className={s.right}>Validados</th><th className={s.right}>Puntos al canjear</th></tr></thead><tbody>{r.benefits.rows.map(row => <tr key={row.kind}><td>{row.name}</td><td className={s.right}>{number(row.count)}</td><td className={s.right}>{number(row.returned)}</td><td className={s.right}>{number(row.validated)}</td><td className={s.right}>{number(row.points)}</td></tr>)}</tbody></table>{!r.benefits.rows.length && <div className={s.empty}>No hay canjes en esta selección.</div>}</div><div className={s.panelBody}><p className={s.small}>Un canje no equivale a asistencia. Los canjes sin fecha de validación no se cuentan como validados. Las devoluciones de puntos se agrupan por su propia fecha de movimiento.</p></div></section></>;
}
export default function Report({ report: r, view, detailName }: { report: ClubReport; view: "summary" | "sellers" | "events" | "detail"; detailName?: string }) {
  const title = view === "summary" ? "El pulso del Club" : view === "sellers" ? "Socios y vendedores" : view === "detail" ? detailName ?? "Detalle del evento" : r.available.benefits ? "Eventos y beneficios" : "Eventos";
  const subtitle = view === "summary" ? "La comunidad que crece, vende y vuelve a encontrarse." : view === "sellers" ? "Quiénes mueven el Club y cómo evoluciona su participación." : view === "detail" ? "Ventas y vendedores de este evento." : "El aporte del Club a cada evento, en un solo lugar.";
  return <>
    <div className={s.pageHeading}><div><p className={s.eyebrow}>Club Glovox · {view === "summary" ? "Resumen" : view === "sellers" ? "Comunidad" : "Eventos"}</p><h1>{title}</h1><p className={s.subtitle}>{subtitle}</p></div>{view === "detail" && <Link className={s.secondary} href={`/club/events${filterQuery(r.filters, { event: null })}`}>Todos los eventos</Link>}</div>
    <Freshness report={r} /><Filters key={JSON.stringify(r.filters)} report={{ filters: r.filters, options: r.options }} members={view === "sellers"} fixedEvent={view === "detail"} />
    {(r.stale || r.sourceError) && <div className={s.callout}><Info size={16} /><span>Mostramos la última carga disponible. Los datos no se pudieron actualizar recientemente.</span></div>}
    {r.summary.missingAmounts > 0 && <div className={s.callout}><Info size={16} /><span>Hay tickets sin monto informado. Las ventas monetarias son parciales.</span></div>}
    {(view === "summary" || view === "events" || view === "detail") && <div className={s.kpis}>
      <Kpi label="Tickets del Club" value={number(r.summary.tickets)} icon={<Ticket size={15} />} note={<Delta comparable={r.comparisonAvailable} value={r.summary.tickets} previous={r.previous.tickets} />} />
      <Kpi label="Vendedores con ventas" value={number(r.summary.sellers)} icon={<Users size={15} />} note={<Delta comparable={r.comparisonAvailable} value={r.summary.sellers} previous={r.previous.sellers} />} />
      <Kpi label={view === "summary" ? "Nuevas inscripciones" : "Participación del Club"} value={view === "summary" ? number(r.summary.newMembers) : percent(r.summary.tickets, r.summary.allTickets)} icon={<UserPlus size={15} />} note={view === "summary" ? `${number(r.summary.registered)} cuentas registradas al cierre` : `Sobre ${number(r.summary.allTickets)} tickets del evento`} />
      <Kpi label="Ventas generadas" value={<Amounts money={r.summary.money} empty="0" />} icon={<TrendingUp size={15} />} note="Moneda original · incluye devoluciones" />
    </div>}
    {view === "summary" && <><div className={s.grid}><Evolution data={r.months} /><section className={s.panel}><div className={s.panelHeader}><div><h2>Eventos que más se mueven</h2><p className={s.subtitle}>Ordenados por tickets del Club.</p></div></div><div className={s.panelBody} /><EventTable report={r} compact /><div className={s.panelBody}><Link className={s.textButton} href={`/club/events${filterQuery(r.filters)}`}>Ver todos los eventos <ArrowRight size={12} style={{ display: "inline" }} /></Link></div></section></div><Prime report={r} /><SellerTable report={r} compact /><Link className={s.textButton} href={`/club/sellers${filterQuery(r.filters)}`}>Explorar socios y vendedores →</Link></>}
    {view === "sellers" && <><div className={s.kpis}><Kpi label="Cuentas registradas" value={number(r.summary.registered)} note="Padrón actual al cierre seleccionado" /><Kpi label="Perfiles completados" value={number(r.summary.completed)} note="Completados dentro del período" /><Kpi label="Vendedores nuevos" value={number(r.firstSellers)} note="Primera venta en el ámbito seleccionado" /><Kpi label="Sin ventas recientes" value={number(r.dormantSellers)} note="Más de 90 días desde su última venta" /></div>
      <div className={s.segments}>{[["all", "Con ventas", r.summary.sellers], ["new", "Primera venta", r.firstSellers], ["dormant", "Sin ventas recientes", r.dormantSellers]].map(([segment, label, count]) => <Link key={segment} className={s.segment} aria-current={r.filters.segment === segment ? "true" : undefined} href={`/club/sellers${filterQuery(r.filters, { segment: segment === "all" ? null : String(segment), page: null })}`}>{label}<span className={s.muted}>{number(Number(count))}</span></Link>)}</div><SellerTable report={r} /><p className={s.small}>La primera y última venta se calculan dentro de los países, eventos y moneda seleccionados. Estos grupos se pueden superponer y no representan pasos de un embudo.</p></>}
    {view === "events" && <><section className={s.panel}><div className={s.panelHeader}><div><h2>Comparación de eventos</h2><p className={s.subtitle}>Ventas por fecha de compra. Abre un evento para ver su detalle.</p></div></div><Coverage report={r} /><EventTable report={r} /></section><Benefits report={r} /></>}
    {view === "detail" && <><Evolution data={r.months} /><SellerTable report={r} base={`/club/events/${encodeURIComponent(r.filters.events[0])}`} /><Benefits report={r} /></>}
    <Definitions report={r} />
  </>;
}
