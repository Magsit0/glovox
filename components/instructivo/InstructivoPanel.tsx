"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, ExternalLink, X } from "lucide-react";

interface Props {
  /** Texto del botón. */
  etiqueta: string;
  /** Título de la barra del panel. */
  titulo: string;
  /** Página propia de la guía (enlace "Abrir en pestaña nueva"). */
  href: string;
  /** Contenido de la guía (Server Component). */
  children: ReactNode;
}

/**
 * Botón que despliega una guía en un panel lateral (portada y hub de Finanzas).
 * Quien monta el botón decide si el usuario tiene el grant de la guía.
 * `children` se monta al abrir, así sus imágenes se piden solo cuando alguien
 * abre la guía.
 */
export default function InstructivoPanel({ etiqueta, titulo, href, children }: Props) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const tituloId = useId();

  useEffect(() => {
    if (!abierto) return;
    const trigger = boton.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [abierto]);

  return (
    <>
      <motion.button
        ref={boton}
        type="button"
        onClick={() => setAbierto(true)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-4 py-2 font-sans text-sm font-medium text-[var(--ink)] shadow-sm transition-colors hover:border-[#9F99F8] hover:bg-[var(--purple-tint)]"
      >
        <BookOpen size={16} strokeWidth={2} className="text-[#9F99F8]" />
        {etiqueta}
      </motion.button>

      <AnimatePresence>
        {abierto && (
          <motion.div
            key="fondo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setAbierto(false)}
            className="fixed inset-0 z-50 bg-black/30"
            aria-hidden="true"
          />
        )}
        {abierto && (
          <motion.aside
            key="panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.25, ease: "easeOut" }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-4xl flex-col bg-[var(--surface-alt)] text-left shadow-xl"
          >
            <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--divider)] bg-[var(--surface)] px-4 sm:px-6">
              <p
                id={tituloId}
                className="flex min-w-0 items-center gap-2 truncate font-display text-base font-bold tracking-tight text-[var(--ink)]"
              >
                <BookOpen size={18} strokeWidth={2} className="shrink-0 text-[#9F99F8]" />
                {titulo}
              </p>
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-sans text-sm text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
                >
                  <ExternalLink size={16} strokeWidth={2} />
                  <span className="hidden sm:inline">Abrir en pestaña nueva</span>
                </a>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  aria-label="Cerrar guía"
                  autoFocus
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
