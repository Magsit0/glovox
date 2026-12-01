import s from "@/components/club/theme.module.css";

export default function Loading() {
  return <div role="status" aria-label="Cargando datos del Club" style={{ display: "grid", gap: 24 }}>
    <div className={s.skeleton} style={{ width: 240, height: 30 }} /><div className={s.panelBody}><div className={s.skeleton} style={{ height: 50 }} /></div>
    <div className={s.kpis}>{[1, 2, 3, 4].map(n => <div key={n} className={s.kpi}><div className={s.skeleton} style={{ height: 72 }} /></div>)}</div><div className={s.skeleton} style={{ height: 310 }} />
  </div>;
}
