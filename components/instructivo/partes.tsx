import type { ReactNode } from "react";
import { canAccessPath, type DashboardPermissions } from "@/lib/permissions";
import { capturaSrc, type Captura } from "@/lib/instructivo/capturas";

/**
 * Piezas compartidas de las guías (Server Components): la guía rápida de la
 * portada y el instructivo de Finanzas. Usan tokens de color, así que siguen
 * el modo oscuro.
 */

const ENLACE =
  "font-medium text-[var(--plan)] underline decoration-1 underline-offset-2 hover:text-[var(--plan-hover)]";

/**
 * Devuelve `ir(href, nombre)`: el nombre de un dashboard como enlace (pestaña
 * nueva, para no perder la guía) solo si el usuario tiene el grant; si no,
 * queda en negrita sin enlace.
 */
export function enlazador(permisos: DashboardPermissions) {
  function enlace(href: string, nombre: string) {
    if (!canAccessPath(permisos, href.split("?")[0])) return <strong>{nombre}</strong>;
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={ENLACE}>
        {nombre}
      </a>
    );
  }
  return enlace;
}

export function Articulo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-5 pb-20 pt-8 font-sans text-[15px] leading-relaxed text-[var(--ink-muted)] sm:px-8 [&_strong]:font-semibold [&_strong]:text-[var(--ink)]">
      <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
        {titulo}
      </h1>
      {children}
    </article>
  );
}

export function Indice({ items }: { items: { id: string; titulo: string }[] }) {
  return (
    <nav
      aria-label="Contenido"
      className="mt-6 rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-5 py-4"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-subtle)]">Contenido</p>
      <ol className="mt-2 space-y-1 text-sm">
        {items.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className="text-[var(--ink)] hover:text-[var(--plan)] hover:underline">
              {s.titulo}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-14 scroll-mt-20 space-y-4">
      <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)]">{titulo}</h2>
      {children}
    </section>
  );
}

export function Sub({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="space-y-4 pt-4">
      <h3 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">{titulo}</h3>
      {children}
    </div>
  );
}

export function Donde({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg bg-[var(--purple-tint)] px-4 py-3 text-sm">
      <span className="mr-1.5 font-semibold text-[var(--ink)]">Dónde:</span>
      {children}
    </p>
  );
}

export function OjoCon({ children }: { children: ReactNode }) {
  return (
    <aside className="rounded-lg border-l-4 border-[#F6C544] bg-[var(--evento-tint)] px-4 py-3 text-sm">
      <p className="font-semibold text-[var(--evento-ink)]">Ojo con</p>
      <ul className="mt-1.5 list-disc space-y-1.5 pl-5">{children}</ul>
    </aside>
  );
}

/** Captura anotada + la explicación de cada número marcado en ella. */
export function Figura({ c, children }: { c: Captura; children: ReactNode }) {
  const src = capturaSrc(c);
  return (
    <figure className="space-y-4">
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        title="Abrir la captura en tamaño real"
        className="block overflow-hidden rounded-lg border border-[var(--divider)] bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        {/* Imagen protegida por grant (/api): el optimizador de next/image no lleva la cookie. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={c.alt}
          width={c.ancho}
          height={c.alto}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
      </a>
      <figcaption>
        <ol className="space-y-2.5">{children}</ol>
      </figcaption>
    </figure>
  );
}

/** Número de la captura (mismo morado que las marcas) + su explicación. */
export function Paso({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#9F99F8] text-xs font-bold text-white"
      >
        {n}
      </span>
      <span>
        <span className="sr-only">{n}. </span>
        {children}
      </span>
    </li>
  );
}
