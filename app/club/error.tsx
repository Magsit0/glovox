"use client";
import s from "@/components/club/theme.module.css";

export default function ClubError({ reset }: { reset: () => void }) {
  return <section className={s.panel} role="alert"><div className={s.empty}><h2>Los datos del Club no están disponibles</h2><p className={s.subtitle}>No pudimos cargar una versión verificada. Intenta nuevamente en un momento.</p><button className={s.button} onClick={reset} style={{ marginTop: 20 }}>Volver a intentar</button></div></section>;
}
