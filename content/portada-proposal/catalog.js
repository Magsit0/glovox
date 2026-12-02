// Design snapshot of the existing destinations; no production data.
export const areas = [
  { id: 'marketing', name: 'Marketing', icon: 'marketing', description: 'Ventas, audiencias e inversión en medios.', items: [
    { id: 'marketing.weekly', name: 'Venta diaria', path: '/marketing/weekly', description: 'Ritmo de venta, origen y campañas del próximo evento.' },
    { id: 'marketing.curvas', name: 'Curvas de venta', path: '/marketing/curvas', description: 'Compara la venta anticipada entre ediciones y temporadas.' },
    { id: 'paid-media', name: 'Paid media', path: '/paid-media', description: 'Gasto, conversiones y retorno por plataforma y campaña.' },
    { id: 'inversion-medios', name: 'Control de inversión PM', path: '/inversion-medios', description: 'Presupuesto y gasto real de medios por evento y día.' },
    { id: 'ticketing', name: 'Ticketing', path: '/ticketing', description: 'Venta histórica por evento, tipo y categoría de ticket.' },
    { id: 'marketing.compradores', name: 'Compradores', path: '/marketing/compradores', description: 'Asistentes, contactos y cobertura de datos por evento.' },
  ] },
  { id: 'finanzas', name: 'Finanzas', icon: 'finance', description: 'Presupuestos, resultados y control del gasto.', items: [
    { id: 'cierre-mensual', name: 'Cierre mensual', path: '/cierre-mensual', description: 'Ingresos, gastos y resultados por negocio y mes.' },
    { id: 'cierre-negocio', name: 'Cierre por negocio', path: '/cierre-negocio', description: 'Presupuesto, gasto real y órdenes de compra de cada negocio.' },
    { id: 'cierre-trimestral', name: 'Cierre trimestral', path: '/cierre-trimestral', description: 'Ventas, asistentes y resultados agregados por trimestre.' },
    { id: 'onepager', name: 'Onepager', path: '/onepager', description: 'Resumen por evento de tickets, alimentos y bebidas.' },
    { id: 'presupuesto', name: 'Presupuesto', path: '/presupuesto', description: 'Proyecta ingresos, margen y costos de un evento.' },
    { id: 'proveedor', name: 'Proveedores', path: '/proveedor', description: 'Gasto por proveedor, evolución y detalle de documentos.' },
    { id: 'interno', name: 'Gasto interno', path: '/interno', description: 'Sueldos y administración de los negocios internos.' },
  ] },
  { id: 'operacion', name: 'Operación y eventos', icon: 'operation', description: 'Consumo, accesos y seguimiento de eventos.', items: [
    { id: 'ffbb', name: 'Alimentos y bebidas', path: '/ffbb', description: 'Resultados de la operación de alimentos y bebidas.', aliases: 'FF&BB AA&BB barras' },
    { id: 'ffbb.evolucion', name: 'Evolución de alimentos y bebidas', path: '/ffbb/evolucion', description: 'Compara el desempeño de alimentos y bebidas en el tiempo.', aliases: 'FF&BB AA&BB barras' },
    { id: 'frees', name: 'Cortesías', path: '/frees', description: 'Revisa las cortesías entregadas por evento.' },
    { id: 'donations', name: 'Donaciones', path: '/donations', description: 'Yoga, donaciones y pagos por asociar a eventos.' },
    { id: 'lacava', name: 'La Cava · Jumbo', path: '/lacava', description: 'Venta diaria, tickets y comparación entre ediciones de La Cava.' },
    { id: 'fds', name: 'Feria del Sánguche', path: '/fds', description: 'Compara ingresos, asistentes y gastos entre ediciones.', aliases: 'FDS' },
  ] },
  { id: 'club', name: 'Club Glovox', icon: 'club', description: 'Comunidad, vendedores y venta del Club.', items: [
    { id: 'club', name: 'Resumen del Club', path: '/club', description: 'Una vista general de la actividad y las ventas de la comunidad.' },
    { id: 'club.sellers', name: 'Socios y vendedores', path: '/club/sellers', description: 'Actividad, ventas y desempeño de los vendedores.' },
    { id: 'club.events', name: 'Eventos del Club', path: '/club/events', description: 'Rendimiento de la comunidad en cada evento.' },
    { id: 'club.earnings', name: 'Venta Club', path: '/club/earnings', description: 'Revisa las ventas y los resultados del Club.' },
  ] },
  { id: 'cierres', name: 'Cierres de eventos', icon: 'closure', description: 'Presentaciones, acuerdos y mapas de ventas.', items: [
    { id: 'cierres.fds-26', name: 'Feria del Sánguche 2026', path: '/cierres/fds-26', description: 'Resultados y acuerdos del cierre del 13 al 15 de noviembre.', aliases: 'FDS' },
    { id: 'cierres.piknic-4-26-27', name: 'Piknic 4 · Temporada 26–27', path: '/cierres/piknic-4-26-27', description: 'Resultados y acuerdos del cierre del 7 de noviembre.' },
    { id: 'cierres.piknic-3-26-27', name: 'Piknic 3 · Temporada 26–27', path: '/cierres/piknic-3-26-27', description: 'Resultados y acuerdos del cierre del 3 de octubre.' },
    { id: 'cierres.mapas', name: 'Mapas de ventas', path: '/cierres/mapas', description: 'Ventas por punto y asistentes por zona sobre el plano de cada evento.' },
  ] },
  { id: 'reportes', name: 'Reportes y activaciones', icon: 'reports', description: 'Resultados de marcas y acciones puntuales.', items: [
    { id: 'reportes.entel.the-grid', name: 'Entel · The Grid', path: '/reportes/entel-the-grid', description: 'Reporte de activación de Entel en The Grid · KI/KI.' },
    { id: 'reportes.grid-kiki-jw', name: 'Johnnie Walker · The Grid KI/KI', path: '/reportes/grid-kiki-jw', description: 'Resultados de la promoción por WhatsApp y su efecto en consumo.', aliases: 'JW' },
  ] },
];
