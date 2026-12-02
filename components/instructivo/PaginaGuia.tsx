import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, BookOpen } from "lucide-react";

/** Página propia de una guía: barra con "volver" + título, y el contenido. */
export default function PaginaGuia({
  volverHref,
  volverTexto,
  titulo,
  children,
}: {
  volverHref: string;
  volverTexto: string;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-svh bg-[var(--surface-alt)]">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-[var(--divider)] bg-[var(--surface)] px-4 sm:px-6">
        <Link
          href={volverHref}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg px-2 py-2 font-sans text-sm text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" />
          {volverTexto}
        </Link>
        <span className="h-5 w-px shrink-0 bg-[var(--divider)]" aria-hidden="true" />
        <p className="flex min-w-0 items-center gap-2 truncate font-display text-base font-bold tracking-tight text-[var(--ink)]">
          <BookOpen className="h-[18px] w-[18px] shrink-0 text-[#9F99F8]" />
          {titulo}
        </p>
      </header>
      <main id="main-content">{children}</main>
    </div>
  );
}
