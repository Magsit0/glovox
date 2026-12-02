import { getNegocioDeEdicion, getNegocioDetail, type NegocioDetail } from "@/lib/queries/cierreNegocio";
import { getRebatePorcentaje } from "@/lib/queries/rebate";
import { aggregateNegocio } from "@/lib/unabase/cierreNegocio";
import {
  edicionAnteriorDe,
  resumenEdicion,
  type EdicionResumen,
} from "@/lib/unabase/edicionAnterior";
import EdicionAnteriorComparacion from "@/components/cierre-negocio/EdicionAnteriorComparacion";

/**
 * Busca la edición anterior del evento y la compara (server component; la
 * página lo envuelve en Suspense para no esperar estas consultas). Ambas
 * ediciones en neto, como el resto del cierre. Sin edición anterior
 * identificable, o si falla una consulta, no
 * muestra nada.
 */
export default async function EdicionAnteriorSection({
  negocioId,
  nombreGlovox,
}: {
  negocioId: string;
  nombreGlovox: string;
}) {
  const nombreAnterior = edicionAnteriorDe(nombreGlovox);
  if (!nombreAnterior) return null;
  const comparacion = await compararConAnterior(negocioId, nombreAnterior).catch(() => null);
  if (!comparacion) return null;
  return <EdicionAnteriorComparacion actual={comparacion.actual} anterior={comparacion.anterior} />;
}

async function compararConAnterior(
  negocioId: string,
  nombreAnterior: string,
): Promise<{ actual: EdicionResumen; anterior: EdicionResumen } | null> {
  const edicion = await getNegocioDeEdicion(nombreAnterior);
  if (!edicion || edicion.negocioId === negocioId) return null;
  const [actual, prev] = await Promise.all([
    getNegocioDetail(negocioId),
    getNegocioDetail(edicion.negocioId),
  ]);
  if (!actual.evento || !prev.evento || !actual.eventoId) return null;
  const [rebateActual, rebatePrev] = await Promise.all([
    getRebatePorcentaje(actual.eventoId),
    getRebatePorcentaje(edicion.eventoId),
  ]);
  const resumenDe = (id: string, d: NegocioDetail, rebate: number | null) =>
    resumenEdicion({
      negocioId: id,
      evento: d.evento!,
      resumen: d.resumen,
      rebatePorcentaje: rebate,
      marcaNeto: d.marcaIngresoNeto,
      mesasVipNeto: d.mesasVipNeto,
      mediosNeto: d.mediosNeto,
      productoNeto: d.productoNeto,
      detalles: {
        marcas: d.marcaDetalle,
        mesasVip: d.mesasVipDetalle,
        medios: d.mediosDetalle,
        producto: d.productoDetalle,
      },
      porCategoriaOficial: aggregateNegocio(d.items, d.gastos, d.ventas, d.ventasAggregate, "oficial")
        .porCategoria,
    });
  return {
    actual: resumenDe(negocioId, actual, rebateActual),
    anterior: resumenDe(edicion.negocioId, prev, rebatePrev),
  };
}
