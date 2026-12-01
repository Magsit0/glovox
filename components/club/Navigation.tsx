"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import s from "./theme.module.css";

export default function Navigation() {
  const path = usePathname(), params = useSearchParams();
  const q = new URLSearchParams(params.toString());
  if (path === "/club/earnings") for (const key of [...q.keys()]) q.delete(key);
  q.delete("year");
  for (const key of ["page", "q", "segment", "sort", "eventSort"]) q.delete(key);
  const suffix = q.size ? `?${q}` : "";
  return <nav className={s.nav} aria-label="Vistas del Club">
    {[["/club", "Resumen"], ["/club/sellers", "Socios y vendedores"], ["/club/events", "Eventos"], ["/club/earnings", "Venta Club"]].map(([href, label]) =>
      <Link key={href} href={href + (href === "/club/earnings" ? "" : suffix)} aria-current={path === href || (href !== "/club" && path.startsWith(href + "/")) ? "page" : undefined}>{label}</Link>)}
  </nav>;
}
