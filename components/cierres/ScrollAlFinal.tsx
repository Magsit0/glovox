"use client";

/**
 * Contenedor con scroll horizontal que abre mostrando el final (lo más
 * reciente de la línea de tiempo del hub `/cierres`).
 */
export default function ScrollAlFinal({
  children,
  className,
  etiqueta,
}: {
  children: React.ReactNode;
  className?: string;
  etiqueta: string;
}) {
  return (
    <div
      role="region"
      aria-label={etiqueta}
      tabIndex={0}
      className={className}
      ref={(el) => {
        if (el) el.scrollLeft = el.scrollWidth;
      }}
    >
      {children}
    </div>
  );
}
