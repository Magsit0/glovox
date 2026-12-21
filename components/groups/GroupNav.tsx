import Image from "next/image";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import {
  NAV_BACK,
  NAV_FORWARD,
  type DashboardGroup,
  type GroupMember,
} from "@/lib/dashboard-groups";

interface Props {
  /** Grupo al que pertenece el dashboard activo. */
  group: DashboardGroup;
  /** key del dashboard activo (member.key). */
  active: string;
  /** Miembros accesibles del grupo, en orden. */
  members: GroupMember[];
}

/**
 * Clases por tema. "brutalist" reproduce exactamente la barra de la home
 * (marketing). "glovox" sigue el manual de marca (docs/STYLE_DASHBOARD.md →
 * TOP BAR): blanco, hairline #E5E5E5, font-sans, acento púrpura #9F99F8 y tabs
 * con subrayado sutil. Solo cambia el estilo visual; estructura y transiciones
 * son idénticas.
 */
const THEME = {
  brutalist: {
    // El negro del brutalismo va por --brutal-ink, no como literal: el grupo
    // MARKETING incluye /paid-media, /inversion-medios y /marketing/compradores,
    // que ofrecen tema oscuro, y sobre --surface #242424 el negro puro da 1,4:1 — la barra
    // perdia titulo, tabs inactivas y bordes. En claro el token ES #000000,
    // asi que la barra no cambia en las otras rutas del grupo.
    nav: "sticky top-0 z-30 flex items-center gap-3 border-b-2 border-[var(--brutal-ink)] bg-[var(--surface)] px-4 py-2.5 sm:px-8",
    logo: "inline-flex shrink-0 items-center justify-center border-2 border-[var(--brutal-ink)] bg-[var(--surface)] p-1.5 transition-colors hover:bg-[#FFFF00]",
    title:
      "shrink-0 font-display text-sm font-black uppercase tracking-tight text-[var(--brutal-ink)] transition-opacity hover:opacity-60 sm:text-base",
    tabs: "ml-auto flex items-center gap-1 overflow-x-auto",
    label:
      "whitespace-nowrap font-mono-data text-[11px] font-bold uppercase tracking-wide sm:text-xs",
    // La activa se queda en negro: la pastilla negra con texto amarillo es el
    // gesto brutalist y sigue leyendose sobre #242424. Lo que se tokeniza es
    // su BORDE, para que la pastilla no se funda con la tarjeta en oscuro.
    tabActive:
      "inline-flex items-center border-2 border-[var(--brutal-ink)] bg-black px-3 py-1.5 text-[#FFFF00]",
    // `hover:text-black` explicito: el hover pinta #FFFF00 de fondo, y con la
    // tinta clara de oscuro el texto sobre amarillo quedaria ilegible.
    tabInactive:
      "inline-flex items-center border-2 border-transparent px-3 py-1.5 text-[var(--brutal-ink)] transition-colors hover:border-[var(--brutal-ink)] hover:bg-[#FFFF00] hover:text-black",
  },
  glovox: {
    nav: "sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-[var(--divider)] bg-[var(--surface)] px-4 sm:px-8",
    logo: "inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--divider)] bg-[var(--surface)] p-1.5 transition-colors hover:bg-[var(--surface-alt)]",
    title:
      "shrink-0 font-display text-base font-bold tracking-tight text-[var(--ink)] transition-opacity hover:opacity-70",
    tabs: "ml-auto flex items-stretch gap-1 self-stretch overflow-x-auto overflow-y-hidden",
    label: "whitespace-nowrap font-sans text-sm",
    tabActive:
      "inline-flex items-center border-b-2 border-[#9F99F8] px-3 font-medium text-[var(--ink)]",
    tabInactive:
      "inline-flex items-center border-b-2 border-transparent px-3 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]",
  },
} as const;

/**
 * Barra persistente de un grupo. Vive en el layout de cada dashboard miembro,
 * así se mantiene fija al saltar entre ellos. Queda anclada durante las view
 * transitions (no se desplaza) para servir de referencia mientras el contenido
 * hace el slide direccional.
 */
export default function GroupNav({ group, active, members }: Props) {
  const t = THEME[group.theme];

  // Garantiza que la pestaña activa esté presente aunque no venga en la lista
  // de accesibles (caso borde: un miembro que no exige permiso explícito).
  const shown = new Set(members.map((m) => m.key));
  const tabs = group.members.filter(
    (m) => shown.has(m.key) || m.key === active,
  );
  const activeIdx = tabs.findIndex((m) => m.key === active);

  return (
    <nav style={{ viewTransitionName: group.navVt }} className={t.nav}>
      <Link
        href="/"
        aria-label="Volver al menú principal"
        transitionTypes={[NAV_BACK]}
        className={t.logo}
      >
        <Image
          src="/glovox_logo_gvx_black.svg"
          alt="Glovox"
          width={18}
          height={18}
        />
      </Link>

      <Link href={group.href} transitionTypes={[NAV_BACK]} className={t.title}>
        {group.title}
      </Link>

      <div className={t.tabs}>
        {tabs.map((m, i) => {
          const isActive = m.key === active;
          const label = <span className={t.label}>{m.label}</span>;

          if (isActive) {
            return (
              <span key={m.key} aria-current="page" className={t.tabActive}>
                {label}
              </span>
            );
          }

          // Fuera de data.glovox.io (artefacto de Claude): otra pestaña.
          if (m.external) {
            return (
              <a
                key={m.key}
                href={m.external}
                target="_blank"
                rel="noopener noreferrer"
                className={`${t.tabInactive} gap-1.5`}
              >
                {label}
                <ExternalLink size={12} strokeWidth={2.5} aria-hidden="true" />
                <span className="sr-only">(se abre en otra pestaña)</span>
              </a>
            );
          }

          // Adelante si la tab está a la derecha de la activa, atrás si está a
          // la izquierda: el slide del contenido respeta la dirección.
          const dir = i > activeIdx ? NAV_FORWARD : NAV_BACK;
          return (
            <Link
              key={m.key}
              href={m.path}
              transitionTypes={[dir]}
              className={t.tabInactive}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
