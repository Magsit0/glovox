/**
 * Rótulo fijo "Montos · Netos, sin IVA" para los dashboards que solo muestran
 * montos netos (Cierre mensual, Cierre de negocio). Ocupa el lugar que tenía el
 * switch neto/bruto, con la misma altura, para que la barra no salte.
 *
 * Sin "use client": es markup estático, se puede renderizar desde server y
 * client components. Lo que siga siendo bruto en esas vistas se rotula aparte
 * como "con IVA", junto a la cifra.
 */
export default function MontosNetos() {
  return (
    <div
      className="flex flex-col gap-1"
      title="Todas las cifras son netas (sin IVA), salvo las que dicen «con IVA»."
    >
      <span className="font-sans text-xs text-[var(--ink-muted)]">Montos</span>
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-3 py-2 font-sans text-xs font-medium text-[var(--ink)]">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
        Netos, sin IVA
      </span>
    </div>
  );
}
