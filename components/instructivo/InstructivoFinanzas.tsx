import type { ReactNode } from "react";
import type { DashboardPermissions } from "@/lib/permissions";
import { CAPTURAS } from "@/lib/instructivo/capturas";
import { Articulo, Donde, Figura, Indice, OjoCon, Paso, Seccion, Sub, enlazador } from "./partes";

/**
 * Instructivo de Finanzas: cómo leer Cierre mensual y Cierre de negocio
 * (Server Component). Lo despliega el botón del hub /finanzas
 * (`InstructivoPanel`) y tiene página propia en /finanzas/instructivo.
 * Permiso: grant de `finanzas.instructivo` (ver lib/instructivo/capturas.ts).
 *
 * Las cifras citadas corresponden a las capturas (2 de diciembre de 2026). Si
 * se regeneran las capturas, revisa las cifras del texto.
 */

const INDICE = [
  { id: "como-usar", titulo: "Cómo usar esta guía" },
  { id: "glosario", titulo: "Glosario" },
  { id: "p1", titulo: "1. ¿Cuánto vende Glovox y cuánto gana?" },
  { id: "p2", titulo: "2. ¿Cómo va un período contra el anterior y contra la meta?" },
  { id: "p3", titulo: "3. ¿Qué tan firmes son estas cifras?" },
  { id: "p4", titulo: "4. ¿Qué formatos de evento rinden más?" },
  { id: "p5", titulo: "5. ¿Quiénes son los principales clientes?" },
  { id: "p6", titulo: "6. ¿En qué se va el gasto?" },
  { id: "p7", titulo: "7. ¿Cómo le fue a un evento frente a su edición anterior?" },
];

const GLOSARIO: { termino: string; significa: ReactNode; donde: ReactNode }[] = [
  {
    termino: "Negocio",
    significa:
      "Cada proyecto registrado en Unabase: un evento propio, un evento para una marca o un servicio a un cliente. Tiene número (8897) y, si es evento propio, código de evento (GLO213).",
    donde: "En todas las vistas",
  },
  {
    termino: "Neto / Con IVA",
    significa:
      "Neto es sin IVA. Las dos vistas van en neto; las pocas cifras que llevan IVA dicen «con IVA».",
    donde: <>Rótulo <strong>Montos · Netos, sin IVA</strong>, arriba</>,
  },
  {
    termino: "Fecha de asignación",
    significa: "Cuándo se creó el negocio en Unabase.",
    donde: "Filtros, Resumen por área y Resumen ejecutivo",
  },
  {
    termino: "Fecha de realización",
    significa: "Cuándo ocurrió el evento. Si falta, se usa la de asignación.",
    donde: "Análisis financiero",
  },
  {
    termino: "Temporada",
    significa:
      "De julio a junio: 25-26 va de julio de 2025 a junio de 2026. Es el ciclo de los eventos propios.",
    donde: "Análisis financiero y Evolución de ingresos",
  },
  {
    termino: "A la misma fecha",
    significa: "Corta cada período en el último mes completo, para comparar tramos iguales.",
    donde: "Análisis financiero › Comparar",
  },
  {
    termino: "Área de negocio",
    significa: "La unidad que vende: eventos propios, eventos de marca, BTL o corporativos.",
    donde: <>Filtro <strong>Áreas</strong> y Resumen por área</>,
  },
  {
    termino: "Categoría de evento",
    significa:
      "La marca del evento propio (Piknic, FDS, GRID, Sundeck…). Los negocios sin evento quedan en Clientes externos, Estructura de áreas o Propios sin evento asignado.",
    donde: "Qué explica la diferencia y Resultado por categoría",
  },
  {
    termino: "Estructura de áreas",
    significa:
      "Bolsas anuales donde un área carga su gasto fijo (por ejemplo, «MARCAS 2026»). Son gasto real, pero no son eventos.",
    donde: "Resultado por categoría",
  },
  {
    termino: "Margen de contribución",
    significa: "Ingresos menos el gasto directo de los eventos. No descuenta la estructura.",
    donde: "Estado de resultados",
  },
  {
    termino: "Gasto de estructura",
    significa: "Gasto interno de Glovox (sueldos, oficina y administración), solo como total mensual.",
    donde: "Estado de resultados",
  },
  {
    termino: "Resultado operacional",
    significa: "Margen de contribución menos gasto de estructura.",
    donde: "Estado de resultados",
  },
  {
    termino: "Preliminar / Cerrado",
    significa:
      "Un negocio queda cerrado cuando Finanzas lo cierra en Unabase. Mientras está preliminar, su venta y su gasto pueden cambiar.",
    donde: "Estado de cierre y Cierre de negocio",
  },
  {
    termino: "Facturado / Por facturar",
    significa: "La parte de la venta que ya tiene factura emitida y la que todavía no.",
    donde: "Estado de cierre y Venta vs facturación",
  },
];


export default function InstructivoFinanzas({ permisos }: { permisos: DashboardPermissions }) {
  const ir = enlazador(permisos);
  const cm = ir("/cierre-mensual", "Cierre mensual");
  const cn = ir("/cierre-negocio", "Cierre de negocio");

  return (
    <Articulo titulo="Cómo leer Cierre mensual y Cierre de negocio">
      <p className="mt-3">
        Las preguntas financieras de Glovox se responden en dos dashboards del grupo{" "}
        <strong>Finanzas</strong>: {cm}, para la compañía completa, y {cn}, para un evento o
        proyecto a la vez.
      </p>

      <Indice items={INDICE} />

      {/* ---------------------------------------------------------------- */}
      <Seccion id="como-usar" titulo="Cómo usar esta guía">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Origen de los datos:</strong> todo sale de Unabase, el sistema donde Glovox
            registra cada negocio con su venta, su presupuesto y sus órdenes de compra. Se actualiza
            una vez al día, cerca de las 08:00 (hora de Chile).
          </li>
          <li>
            <strong>Cómo leer cada sección:</strong> cada una parte con una pregunta, dice en qué
            pestaña y panel está la respuesta, muestra una captura con números y termina con un{" "}
            <strong>Ojo con</strong>: lo que conviene saber para no sacar una conclusión equivocada.
          </li>
          <li>
            <strong>Las capturas</strong> son del 2 de diciembre de 2026; las cifras de ejemplo del
            texto corresponden a esa fecha. Haz clic en una captura para verla en tamaño real.
          </li>
        </ul>
        <p>
          Los montos están en pesos chilenos (CLP) y son netos, sin IVA. Las pocas cifras que
          llevan IVA lo dicen junto al número («con IVA»).
        </p>

        <Sub titulo="Los filtros de Cierre mensual">
          <p>
            Están arriba de todo y afectan las tres pestañas. El contador de la esquina dice
            cuántos negocios quedan dentro.
          </p>
          <Figura c={CAPTURAS.filtros}>
            <Paso n={1}>
              <strong>Eventos:</strong> atajos a los formatos principales (Piknic, Feria del
              Sánguche, Bocas Moradas, Sundeck, GRID), con su temporada.
            </Paso>
            <Paso n={2}>
              <strong>Áreas:</strong> eventos propios, eventos de marca, BTL o corporativos.
            </Paso>
            <Paso n={3}>
              <strong>Año:</strong> el año de la fecha de asignación. Al lado puedes fijar un rango
              de fechas exacto.
            </Paso>
            <Paso n={4}>
              <strong>Montos:</strong> recuerda que todo el dashboard va en neto, sin IVA.
            </Paso>
          </Figura>
          <p>
            Los menús del medio afinan por área, categoría, estado o evento. Para volver a ver todo,
            quita la selección.
          </p>
        </Sub>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="glosario" titulo="Glosario">
        <p>
          Casi todas las diferencias entre dos cifras se explican por la fecha que usa cada vista.
        </p>
        <div className="overflow-x-auto rounded-lg border border-[var(--divider)] bg-[var(--surface)]">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--divider)] text-xs uppercase tracking-wide text-[var(--ink-subtle)]">
                <th className="px-4 py-2.5 font-semibold">Término</th>
                <th className="px-4 py-2.5 font-semibold">Qué significa</th>
                <th className="px-4 py-2.5 font-semibold">Dónde importa</th>
              </tr>
            </thead>
            <tbody>
              {GLOSARIO.map((g) => (
                <tr key={g.termino} className="border-b border-[var(--divider)] align-top last:border-b-0">
                  <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-[var(--ink)]">{g.termino}</td>
                  <td className="px-4 py-2.5">{g.significa}</td>
                  <td className="px-4 py-2.5">{g.donde}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p1" titulo="1. ¿Cuánto vende Glovox y cuánto gana?">
        <Donde>
          {cm} › pestaña <strong>Análisis financiero</strong> › tabla{" "}
          <strong>Estado de resultados por período</strong>, con <strong>Período: Temporada</strong>{" "}
          (ver pregunta 2). Deja los filtros de arriba como vienen: todos los eventos y todas las
          áreas.
        </Donde>
        <Figura c={CAPTURAS.eerr}>
          <Paso n={1}>
            <strong>Cada columna es una temporada</strong>, de julio a junio. La última cerrada es
            25-26.
          </Paso>
          <Paso n={2}>
            <strong>Var. ingresos vs temporada anterior:</strong> cuánto crecieron los ingresos. En
            25-26 fueron $9.375 millones, 53,7% más que en 24-25.
          </Paso>
          <Paso n={3}>
            <strong>% margen de contribución:</strong> lo que queda de cada peso de ingreso después
            de pagar el gasto directo de los eventos. En 25-26, 10,2%.
          </Paso>
        </Figura>
        <p>
          La tabla se lee de arriba hacia abajo: <strong>Ingresos</strong> menos{" "}
          <strong>Gasto directo de eventos</strong> da el <strong>Margen de contribución</strong>;
          si a eso le restas el <strong>Gasto de estructura GLOVOX</strong>, queda el{" "}
          <strong>Resultado operacional</strong>. La flecha junto a <em>Gasto directo de eventos</em>{" "}
          abre su detalle por categoría de gasto.
        </p>
        <OjoCon>
          <li>
            <strong>La temporada en curso (26-27) está incompleta.</strong> Tiene la venta de los
            eventos ya realizados, pero parte de su gasto aún no se registra; por eso su margen se ve
            más alto de lo que terminará. Para compararla, usa <em>A la misma fecha</em> (pregunta 2).
          </li>
          <li>
            <strong>El recuadro «Ojo al comparar años».</strong> Parte del gasto fijo se registraba
            como gasto directo y con los años pasó a estructura. Para comparar el gasto fijo entre
            años, suma ambas líneas.
          </li>
          <li>
            <strong>Las abreviaturas.</strong> En las tablas los montos van completos; en tarjetas y
            gráficos, M son millones y B, miles de millones: $9.4B son $9.400 millones.
          </li>
        </OjoCon>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p2" titulo="2. ¿Cómo va un período contra el anterior y contra la meta?">
        <Donde>
          {cm}. Para comparar períodos, pestaña <strong>Análisis financiero</strong>; para ver la
          tendencia y las metas, pestaña <strong>Resumen por área</strong>.
        </Donde>

        <Sub titulo="Elegir el período y la comparación">
          <p>
            Están sobre la tabla del Estado de resultados, en <strong>Análisis financiero</strong>.
          </p>
          <Figura c={CAPTURAS.periodo}>
            <Paso n={1}>
              <strong>Período:</strong> agrupa la tabla por mes, trimestre, año o temporada.
            </Paso>
            <Paso n={2}>
              <strong>Comparar:</strong> <em>Temporada completa</em> compara temporadas enteras.{" "}
              <em>A la misma fecha</em> corta todas las temporadas en el mismo mes, para comparar la
              temporada en curso con el mismo tramo de las anteriores. El tramo avanza cada mes; en
              las capturas va de julio a noviembre.
            </Paso>
          </Figura>
          <OjoCon>
            <li>
              El aviso de la derecha cuenta los negocios sin fecha de realización. Esos se ubican
              por su fecha de asignación, y el filtro de fechas de arriba siempre usa la de
              asignación.
            </li>
          </OjoCon>
        </Sub>

        <Sub titulo="Qué explica la diferencia">
          <p>En la misma pestaña, bajo el Estado de resultados.</p>
          <Figura c={CAPTURAS.diferencia}>
            <Paso n={1}>
              <strong>Temporada:</strong> la que quieres explicar; se compara con la anterior.
            </Paso>
            <Paso n={2}>
              <strong>Agrupación:</strong> por categoría de evento (GRID, Piknic, FDS…) o por área
              de negocio.
            </Paso>
            <Paso n={3}>
              <strong>Resumen:</strong> la variación total y lo que más pesa. En 25-26, ingresos por
              $9.4B contra $6.1B en 24-25 (+54%), sobre todo por GRID, JUMBO y Clientes externos.
            </Paso>
            <Paso n={4}>
              <strong>Cada fila:</strong> ingresos y margen de ambas temporadas, con su diferencia.
              La flecha abre los negocios que la componen.
            </Paso>
          </Figura>
          <OjoCon>
            <li>
              Un «—» indica que esa categoría no tuvo negocios en esa temporada, porque el formato es
              nuevo o no se hizo ese año.
            </li>
          </OjoCon>
        </Sub>

        <Sub titulo="Evolución de ingresos por área">
          <p>
            Pestaña <strong>Resumen por área</strong> › <strong>Evolución de ingresos por área</strong>.
            Cada color es un área y el número sobre cada columna, el total del período.
          </p>
          <Figura c={CAPTURAS.evolucion}>
            <Paso n={1}>
              <strong>Columnas o Área:</strong> la misma información en columnas apiladas o en un
              gráfico de área.
            </Paso>
            <Paso n={2}>
              <strong>Por mes, Por año o Por temporada:</strong> cómo se agrupa el tiempo.
            </Paso>
          </Figura>
          <OjoCon>
            <li>
              Este gráfico ubica cada negocio por su fecha de asignación, y el Análisis financiero
              por su fecha de realización. Por eso los totales de un mismo período pueden diferir un
              poco. La última columna corresponde al período en curso.
            </li>
          </OjoCon>
        </Sub>

        <Sub titulo="Metas del año">
          <p>
            Pestaña <strong>Resumen por área</strong> › <strong>Metas</strong>, una tarjeta por cada
            área con meta anual (por ejemplo, Producción de eventos propios y Corporativos).
          </p>
          <Figura c={CAPTURAS.metas}>
            <Paso n={1}>
              <strong>Acumulado vs meta anual:</strong> qué parte de la meta del año ya está vendida.
            </Paso>
            <Paso n={2}>
              <strong>Las tres líneas:</strong> <em>Ingreso acumulado</em> es lo vendido;{" "}
              <em>Facturado acumulado</em>, lo ya facturado; <em>Pacing meta</em>, el ritmo que
              llevaría la meta si avanzara parejo durante el año. La etiqueta de la esquina compara
              lo vendido con ese ritmo.
            </Paso>
            <Paso n={3}>
              <strong>Total facturado:</strong> lo facturado en el año.
            </Paso>
          </Figura>
          <OjoCon>
            <li>Las metas van por año calendario (enero a diciembre), no por temporada.</li>
          </OjoCon>
        </Sub>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p3" titulo="3. ¿Qué tan firmes son estas cifras?">
        <Donde>
          {cm} › pestaña <strong>Resumen ejecutivo</strong> › <strong>Estado de cierre</strong>.
          Antes, elige arriba el <strong>Año</strong> que quieres revisar; la captura muestra 2026.
        </Donde>
        <p>
          Cada negocio pasa por cuatro pasos antes de que sus cifras sean definitivas. El panel dice
          cuánto falta en cada uno para los negocios del filtro:
        </p>
        <Figura c={CAPTURAS.estadoCierre}>
          <Paso n={1}>
            <strong>Facturado:</strong> qué parte de lo vendido ya se facturó. En 2026, $4.7B de
            $6.8B.
          </Paso>
          <Paso n={2}>
            <strong>Compras cerradas:</strong> negocios que ya no emitirán más órdenes de compra.
          </Paso>
          <Paso n={3}>
            <strong>Gasto justificado:</strong> gasto respaldado con su factura o boleta.
          </Paso>
          <Paso n={4}>
            <strong>Cerrados en Unabase:</strong> negocios con cierre final. Mientras un negocio no
            llega a este paso, su venta y su gasto pueden cambiar.
          </Paso>
        </Figura>
        <OjoCon>
          <li>
            <strong>Usa siempre el filtro de Año en esta pestaña.</strong> Sin él, las tarjetas y las
            alertas suman toda la historia de Glovox.
          </li>
          <li>
            <strong>Lo no facturado no es venta perdida.</strong> Muchas facturas se emiten después
            del evento o por hitos acordados con el cliente.
          </li>
          <li>
            <strong>Gasto justificado se calcula sobre el gasto ya registrado.</strong> Un gasto sin
            orden de compra todavía no aparece; por eso un año con compras abiertas puede sumar más
            gasto.
          </li>
          <li>
            <strong>Un negocio a la vez:</strong> los mismos cuatro pasos aparecen en el encabezado
            de Cierre de negocio (pregunta 7).
          </li>
        </OjoCon>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p4" titulo="4. ¿Qué formatos de evento rinden más?">
        <Donde>
          {cm} › pestaña <strong>Resumen ejecutivo</strong> ›{" "}
          <strong>Resultado por categoría de evento</strong>, con un <strong>Año</strong> elegido
          arriba. La captura muestra 2025, el último año completo.
        </Donde>
        <Figura c={CAPTURAS.categoria}>
          <Paso n={1}>
            <strong>Negocio, Área o Categoría:</strong> el nivel al que se agrupa el resultado.{" "}
            <em>Categoría</em> junta todas las ediciones de un formato: todas las Piknic, todas las
            FDS.
          </Paso>
        </Figura>
        <p>
          Cada barra es el margen del formato en el año: ingresos menos gasto directo. Las verdes son
          positivas, las rosadas negativas, ordenadas de mayor a menor.
        </p>
        <OjoCon>
          <li>
            <strong>Tres filas no son formatos.</strong> <em>Clientes externos</em> reúne los
            servicios a marcas y empresas; <em>Estructura de áreas</em>, el gasto fijo anual de cada
            área, que siempre resta; <em>Propios sin evento asignado</em>, negocios propios que aún no
            están vinculados a su evento en Unabase.
          </li>
          <li>
            <strong>El año se cuenta por fecha de asignación.</strong> Un evento de enero cuyo
            negocio se creó en octubre cae en el año anterior. Para comparar formatos por temporada,
            usa <em>Qué explica la diferencia</em> (pregunta 2) agrupado por categoría de evento.
          </li>
        </OjoCon>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p5" titulo="5. ¿Quiénes son los principales clientes?">
        <Donde>
          {cm} › pestaña <strong>Resumen ejecutivo</strong> › tarjetas de arriba, con un{" "}
          <strong>Año</strong> elegido. La captura muestra 2026.
        </Donde>
        <Figura c={CAPTURAS.tarjetas}>
          <Paso n={1}>
            <strong>Top cliente externo:</strong> la empresa con más ingresos en el filtro y en
            cuántos negocios. En 2026, Jumbo Supermercados, con $693.7M en 3 negocios.
          </Paso>
        </Figura>
        <p>Para ver el resto:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Todos los clientes externos de una temporada:</strong> pestaña{" "}
            <strong>Análisis financiero</strong> › <em>Qué explica la diferencia</em> › fila{" "}
            <strong>Clientes externos</strong>. La flecha abre la lista de negocios, cada uno con su
            cliente.
          </li>
          <li>
            <strong>Quién paga un evento propio:</strong> {cn} › <strong>Ventas</strong> ›{" "}
            <em>Top clientes</em> (ticketera, medios de pago y marcas), y la tarjeta{" "}
            <strong>Ingresos marcas</strong> de <em>Inputs externos</em>, con el aporte de cada
            auspiciador.
          </li>
        </ul>
        <OjoCon>
          <li>
            <strong>En los eventos propios, el cliente que registra Unabase es la propia Glovox</strong>,
            y por eso no cuenta en <em>Top cliente externo</em>. Sus ingresos vienen del público, a
            través de la ticketera, y de las marcas.
          </li>
          <li>
            <strong>Un mismo grupo puede aparecer con varios nombres.</strong> Cada cliente es una
            razón social: Cervecería CCU, Embotelladoras Chilenas Unidas y Comercial CCU figuran por
            separado.
          </li>
        </OjoCon>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p6" titulo="6. ¿En qué se va el gasto?">
        <Donde>
          {cm} › pestaña <strong>Análisis financiero</strong> ›{" "}
          <strong>Análisis vertical (% del ingreso)</strong>, bajo el Estado de resultados. Cada
          categoría de gasto aparece como porcentaje del ingreso de su columna, así se pueden
          comparar períodos de tamaño distinto.
        </Donde>
        <Figura c={CAPTURAS.vertical}>
          <Paso n={1}>
            <strong>Por período o Por área:</strong> columnas por temporada (o el período elegido) o
            por área de negocio.
          </Paso>
          <Paso n={2}>
            <strong>Una categoría:</strong> cuánto de cada peso de ingreso se fue en ella. SUELDOS
            pasó de 24,6% en 21-22 a 9,2% en 25-26.
          </Paso>
          <Paso n={3}>
            <strong>Gasto directo total:</strong> la suma de las categorías. Lo que falta para 100%
            es el margen de contribución: en 25-26, 89,8% de gasto y 10,2% de margen.
          </Paso>
        </Figura>
        <p>
          Un color más intenso indica más peso dentro de la tabla. Para un evento puntual, {cn} ›{" "}
          <strong>Gastos</strong> muestra presupuesto contra gasto real por categoría, los
          principales proveedores y el estado de las órdenes de compra.
        </p>
        <OjoCon>
          <li>
            <strong>SIN CLASIFICAR</strong> es gasto que no calza con el catálogo oficial de
            categorías. Pesa más en las temporadas antiguas, así que compara categorías sobre todo
            desde 23-24.
          </li>
          <li>
            <strong>El gasto fijo cambió de lugar con los años.</strong> Categorías como SUELDOS
            bajan en parte porque ese gasto pasó a estructura (recuadro «Ojo al comparar años»,
            pregunta 1).
          </li>
          <li>
            <strong>La temporada en curso tiene gasto por registrar</strong>, así que su gasto
            directo total todavía va a subir.
          </li>
        </OjoCon>
      </Seccion>

      {/* ---------------------------------------------------------------- */}
      <Seccion id="p7" titulo="7. ¿Cómo le fue a un evento frente a su edición anterior?">
        <Donde>
          {cn}, un negocio a la vez. Las capturas usan{" "}
          {ir("/cierre-negocio?id=8150", "Piknic 4 25-26")}, un evento ya facturado.
        </Donde>

        <Sub titulo="Elegir el negocio y ver qué tan cerrado está">
          <Figura c={CAPTURAS.encabezado}>
            <Paso n={1}>
              <strong>Negocio:</strong> busca por número, código de evento (GLO186) o nombre. Las
              flechas de los costados pasan al negocio anterior o al siguiente.
            </Paso>
            <Paso n={2}>
              <strong>Cierre final o preliminar:</strong> final cuando el negocio está cerrado en
              Unabase; preliminar mientras no lo esté.
            </Paso>
            <Paso n={3}>
              <strong>Los cuatro pasos de la pregunta 3</strong>, para este negocio: ya está
              facturado y con las compras cerradas; faltan $50.9M de gasto por justificar y el cierre
              en Unabase.
            </Paso>
          </Figura>
          <p>
            <em>Descargar PDF</em> guarda el informe completo.
          </p>
        </Sub>

        <Sub titulo="Ingresos del evento">
          <p>
            El bloque <strong>Inputs externos</strong> suma lo que generó el evento según los
            sistemas que lo registran: la ticketera, OnFire (comida y bebida) y ONEPAGER, la planilla
            de Glovox para marcas, mesas VIP, medios y producto.
          </p>
          <Figura c={CAPTURAS.inputs}>
            <Paso n={1}>
              <strong>Asistentes</strong> del evento.
            </Paso>
            <Paso n={2}>
              <strong>Total o Percápita:</strong> montos totales o por asistente.
            </Paso>
            <Paso n={3}>
              <strong>Fuente:</strong> de qué sistema viene cada cifra.
            </Paso>
            <Paso n={4}>
              <strong>Total ingresos netos:</strong> la suma sin IVA ($288.1M) y su distribución.
              Aquí, 36,6% tickets, 31,3% comida y bebida, y 21,2% marcas. Debajo de cada cifra van
              su IVA y el total con IVA.
            </Paso>
          </Figura>
          <p>
            <em>Rebate</em> es la parte del cargo por servicio de la ticketera que le corresponde a
            Glovox.
          </p>
        </Sub>

        <Sub titulo="Resultado del negocio">
          <p>
            El bloque <strong>Admin y finanzas: Unabase</strong> muestra lo comprometido y lo
            ejecutado.
          </p>
          <Figura c={CAPTURAS.resultado}>
            <Paso n={1}>
              <strong>Montos:</strong> todo el bloque va en neto, sin IVA. Bajo la venta neta se
              muestra, además, el total con IVA.
            </Paso>
            <Paso n={2}>
              <strong>Esperado:</strong> la venta de la nota de venta menos el gasto presupuestado.
              Utilidad esperada: $95.2M, 32,1%.
            </Paso>
            <Paso n={3}>
              <strong>Real:</strong> la venta facturada menos el gasto con orden de compra.
            </Paso>
            <Paso n={4}>
              <strong>Avisos:</strong> <em>No reconcilia con lo documentado</em> indica que el gasto
              de las órdenes de compra ($212.4M) no coincide con el de las facturas recibidas
              ($216.6M). Se ajusta al justificar el gasto. Si la diferencia viene de un error
              conocido de Unabase (Error # 53), aparece como nota gris y no como aviso.
            </Paso>
            <Paso n={5}>
              <strong>Utilidad real facturada:</strong> $84.1M, 28,4% de la venta. El selector $ / %
              cambia entre monto y margen.
            </Paso>
          </Figura>
          <OjoCon>
            <li>
              La venta neta de Unabase debería calzar con el total de <em>Inputs externos</em>. Si no
              calzan, falta facturar o cargar algo en una de las dos fuentes.
            </li>
          </OjoCon>
        </Sub>

        <Sub titulo="Comparación con la edición anterior">
          <p>
            Viene plegada; se abre con <strong>Ver comparación</strong>.
          </p>
          <Figura c={CAPTURAS.comparacion}>
            <Paso n={1}>
              <strong>Revisar cierre de la edición anterior:</strong> abre el cierre de Piknic 4
              24-25 en otra pestaña.
            </Paso>
            <Paso n={2}>
              <strong>Ver u ocultar</strong> la comparación.
            </Paso>
            <Paso n={3}>
              <strong>Total o Por asistente:</strong> por asistente descuenta la diferencia de tamaño
              entre ediciones.
            </Paso>
            <Paso n={4}>
              <strong>Sin carga:</strong> marcas, medios y producto se cargan en ONEPAGER desde la
              temporada 25-26, así que las ediciones anteriores no los tienen. <em>Total cargado</em>{" "}
              suma solo lo cargado; por eso compara línea por línea: tickets −0,4%, comida y bebida
              +19,9%.
            </Paso>
            <Paso n={5}>
              <strong>Utilidad:</strong> venta neta menos gasto real según Unabase, comparable entre
              ediciones. $84.8M contra $84.1M: la venta creció 19,3% y el gasto, 29,8%.
            </Paso>
          </Figura>
          <p>Más abajo, la misma tabla compara el gasto por categoría.</p>
          <OjoCon>
            <li>
              La comparación aparece solo cuando el evento tiene una edición anterior identificable
              (FDS 26 con FDS 25, Piknic 4 26-27 con Piknic 4 25-26). Si alguna de las dos está en
              cierre preliminar, sus cifras todavía pueden cambiar.
            </li>
          </OjoCon>
        </Sub>
      </Seccion>
    </Articulo>
  );
}
