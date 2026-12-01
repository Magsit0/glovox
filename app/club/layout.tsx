import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireClubSession } from "@/lib/club/report";
import { cinetype, cinetypeMono } from "@/components/club/fonts";
import Navigation from "@/components/club/Navigation";
import s from "@/components/club/theme.module.css";

export default async function ClubLayout({ children }: { children: React.ReactNode }) {
  await requireClubSession();
  return <div className={`${s.scope} ${cinetype.variable} ${cinetypeMono.variable}`} lang="es" data-club-brand>
    <header className={s.header}><div className={s.headerInner}><div className={s.headerTop}>
      <Link href="/club" className={s.brand} aria-label="Club Glovox, resumen"><Image src="/glovox_logo_gvx_black.svg" alt="Glovox" width={25} height={25} priority /><span>Club Glovox</span></Link>
      <Link href="/" className={s.back}><ArrowLeft size={13} />Glovox Data</Link>
    </div><Suspense fallback={<div style={{ height: 37 }} />}><Navigation /></Suspense></div></header>
    <main id="main-content" className={s.main}>{children}</main>
  </div>;
}
