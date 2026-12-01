import type { Metadata } from "next";
import { Suspense } from "react";
import { getMonthlyEarningsByCountry } from "@/lib/queries/comunidad";
import { getMpMonthlyEarnings } from "@/lib/mercadopago";
import EarningsChart from "@/components/charts/EarningsChart";
import { requireClubSession } from "@/lib/club/report";
import { loadLegacyEarnings } from "@/lib/club/legacy-earnings";
import { getMonthlyPenToClpRates } from "@/lib/club/earnings-fx";
import { earningsMonths, earningsYear } from "@/lib/club/earnings";
import { localDay } from "@/lib/club/filters";
import type { SearchParams } from "@/lib/club/types";
import s from "@/components/club/theme.module.css";

export const metadata: Metadata = { title: "Club Glovox · Venta Club" };
export const dynamic = "force-dynamic";
async function EarningsSection({ country, year, today }: { country: string | null; year: number; today: string }) {
  const earnings = await loadLegacyEarnings(country, { sales: getMonthlyEarningsByCountry, payments: getMpMonthlyEarnings });
  const needsFx = earnings.data.some(row => row.month.startsWith(`${year}-`) && row.country === "peru" && row.revenue !== 0);
  const rates = needsFx ? await getMonthlyPenToClpRates(year, today) : [];
  return <EarningsChart rows={earningsMonths(earnings.data, earnings.mpData, rates, year, today, earnings.mpAvailable)}
    year={year} currentYear={Number(today.slice(0, 4))} currentMonth={today.slice(0, 7)} mpAvailable={earnings.mpAvailable} />;
}
export default async function EarningsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [session, params] = await Promise.all([requireClubSession(), searchParams]);
  const today = localDay(new Date()), year = earningsYear(params.year, today);
  return <>
    <div className={s.pageHeading}><div><p className={s.eyebrow}>Club Glovox · Ventas</p><h1>Venta Club</h1>
      <p className={s.subtitle}>Ventas de tickets y cobros de membresía, mes a mes. Perú se convierte a CLP con la tasa de cada mes.</p>
    </div></div>
    {session.user.country && <p className={s.callout}>Solo se muestran las ventas de tu país. Los cobros de membresía no tienen desglose por país y no están disponibles en esta vista.</p>}
    <Suspense key={year} fallback={<div className={s.skeleton} style={{ height: 400 }} role="status" aria-label="Cargando Venta Club" />}>
      <EarningsSection country={session.user.country} year={year} today={today} />
    </Suspense>
  </>;
}
