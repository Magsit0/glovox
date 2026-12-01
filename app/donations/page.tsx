import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { getDonationDashboard, getJardinBoskoProject } from "@/lib/queries/donations";
import DonationProjectCard from "@/components/DonationProjectCard";
import DonationReport from "./report";
import { cinetype, cinetypeMono } from "./brand/fonts";
import tokens from "./brand/tokens.module.css";
import styles from "./donations.module.css";

export const metadata: Metadata = { title: "Donaciones · Glovox" };
export const dynamic = "force-dynamic";

function LoadFailure({ project = false }: { project?: boolean }) {
  return (
    <div role="alert" className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 text-sm">
      <p className="font-bold">No pudimos consultar {project ? "la estimación de Jardín Bosko" : "las donaciones"} en BigQuery.</p>
      <p className="mt-2 text-[var(--color-text-secondary)]">Los montos no están disponibles en este momento.</p>
      <form action="/donations" method="get"><button type="submit" className={`mt-3 ${styles.button}`}>Volver a intentar</button></form>
    </div>
  );
}

async function DonationsSection({ page }: { page?: string | string[] }) {
  let data;
  try {
    data = await getDonationDashboard(page);
  } catch {
    console.error("[donations] BigQuery dashboard query failed");
    return <LoadFailure />;
  }
  return <DonationReport data={data} />;
}

async function BoskoSection() {
  let project;
  try {
    project = await getJardinBoskoProject();
  } catch {
    console.error("[donations] BigQuery Bosko query failed");
    return <LoadFailure project />;
  }
  return (
    <details className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)]">
      <summary className="cursor-pointer rounded-[var(--radius-lg)] p-6 font-bold focus-visible:outline-2">
        Jardín Bosko · estimación histórica de asignación
      </summary>
      <div className="px-4 pb-4 sm:px-6 sm:pb-6"><DonationProjectCard project={project} /></div>
    </details>
  );
}

function LoadingReport() {
  return (
    <div role="status" aria-label="Consultando donaciones en BigQuery" className="space-y-6">
      <p className="text-sm text-[var(--color-text-secondary)]">Consultando donaciones…</p>
      <div className="grid gap-4 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)]" />)}
      </div>
      <div aria-hidden="true" className="h-96 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)]" />
    </div>
  );
}

export default async function DonationsPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  if (!session?.user) redirect("/login");
  if (!canAccessPath(session.user.permissions, "/donations")) redirect("/");
  // The shared collector is currently a Chile-only source; no Peru attribution exists.
  const supportedCountry = session.user.country !== "PE";

  return (
    <main id="main-content" className={`${cinetype.variable} ${cinetypeMono.variable} ${tokens.root} ${styles.root} min-h-screen px-4 py-6 md:px-6 md:py-8`}>
      <div className="mx-auto max-w-[1052px] space-y-8">
        <header className="border-b border-[var(--color-border-subtle)] pb-6">
          <Link href="/" aria-label="Volver al menú principal" className="mb-5 inline-flex size-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] hover:bg-[var(--color-surface-tint)]">
            <Image src="/glovox_logo_gvx_black.svg" alt="Glovox" width={24} height={24} priority />
          </Link>
          <h1 className="text-2xl font-bold leading-[30px]">Donaciones</h1>
          <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">Yoga y cortesías por evento · Chile · Montos en CLP</p>
        </header>
        {supportedCountry ? <>
          <Suspense fallback={<LoadingReport />}>
            <DonationsSection page={params.page} />
          </Suspense>
          <Suspense fallback={<p role="status" className="text-sm text-[var(--color-text-secondary)]">Consultando estimación de Jardín Bosko…</p>}>
            <BoskoSection />
          </Suspense>
        </> : <p className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 text-sm">La fuente de donaciones de Perú aún no está disponible.</p>}
      </div>
    </main>
  );
}
