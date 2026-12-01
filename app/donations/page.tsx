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

export const metadata: Metadata = { title: "Donaciones · Glovox" };
export const dynamic = "force-dynamic";

function LoadFailure({ project = false }: { project?: boolean }) {
  return (
    <div role="alert" className="rounded-lg border border-[#E5E5E5] bg-white p-6 text-sm">
      <p className="font-medium">No pudimos consultar {project ? "la estimación de Jardín Bosko" : "las donaciones"} en BigQuery.</p>
      <p className="mt-2 text-[#666666]">Los montos no están disponibles en este momento.</p>
      <form action="/donations" method="get"><button type="submit" className="mt-3 inline-flex min-h-11 items-center rounded underline underline-offset-4 focus-visible:outline-2">Volver a intentar</button></form>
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
    <details className="rounded-lg border border-[#E5E5E5] bg-white">
      <summary className="cursor-pointer rounded-lg p-6 font-medium focus-visible:outline-2">
        Jardín Bosko · estimación histórica de asignación
      </summary>
      <div className="px-4 pb-4 sm:px-6 sm:pb-6"><DonationProjectCard project={project} /></div>
    </details>
  );
}

function LoadingReport() {
  return (
    <div role="status" aria-label="Consultando donaciones en BigQuery" className="space-y-6">
      <p className="text-sm text-[#666666]">Consultando donaciones…</p>
      <div className="grid gap-6 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-lg sm:h-44 border border-[#E5E5E5] bg-white" />)}
      </div>
      <div aria-hidden="true" className="h-96 rounded-lg border border-[#E5E5E5] bg-white" />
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
    <main id="main-content" className="min-h-screen bg-[#FAFAFA] px-4 py-10 text-[#333333] sm:px-8">
      <div className="mx-auto max-w-[1600px] space-y-8">
        <header className="border-b border-[#E5E5E5] pb-6">
          <Link href="/" aria-label="Volver al menú principal" className="mb-5 inline-flex rounded-lg border border-[#E5E5E5] bg-white p-2 focus-visible:outline-2">
            <Image src="/glovox_logo_gvx_black.svg" alt="Glovox" width={24} height={24} priority />
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-tight">Donaciones</h1>
          <p className="mt-2 text-sm text-[#666666]">Yoga y cortesías por evento · Chile · Montos en CLP</p>
        </header>
        {supportedCountry ? <>
          <Suspense fallback={<LoadingReport />}>
            <DonationsSection page={params.page} />
          </Suspense>
          <Suspense fallback={<p role="status" className="text-sm text-[#666666]">Consultando estimación de Jardín Bosko…</p>}>
            <BoskoSection />
          </Suspense>
        </> : <p className="rounded-lg border border-[#E5E5E5] bg-white p-6 text-sm">La fuente de donaciones de Perú aún no está disponible.</p>}
      </div>
    </main>
  );
}
