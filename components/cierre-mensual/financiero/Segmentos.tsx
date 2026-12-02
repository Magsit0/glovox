"use client";

/** Control segmentado de la pestaña "Análisis financiero" (Período, Comparar, Agrupar). */
export default function Segmentos<K extends string>({
  opciones,
  activo,
  onChange,
}: {
  opciones: { key: K; label: string }[];
  activo: K;
  onChange: (k: K) => void;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-lg border border-[#E5E5E5] bg-white p-0.5">
      {opciones.map((o) => {
        const active = activo === o.key;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={active}
            className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
              active ? "bg-[#F0EFFE] text-[#9F99F8]" : "text-[#666666] hover:text-[#333333]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
