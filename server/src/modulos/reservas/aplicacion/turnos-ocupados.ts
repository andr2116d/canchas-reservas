import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';
import { TurnoNoDisponibleError } from '../dominio/turno-no-disponible.error';
import {
  type OtraCancha,
  TurnosOcupadosError,
} from '../dominio/turnos-seguidos';
import type { TurnosDelLocal, TurnosPedidos } from './turnos-del-local.port';

/** Cómo están las canchas de un tipo en un rango, con las mismas reglas del mapa. */
export interface CanchasDelRango {
  ejecutar(rango: {
    tipo: TipoDeCancha;
    inicio: Date;
    fin: Date;
  }): Promise<{ canchas: { id: number; nombre: string; estado: string }[] }>;
}

/** Las otras canchas del mismo tipo libres durante todo el rango. */
async function otrasCanchasLibres(
  canchasDelRango: CanchasDelRango,
  rango: { canchaId: number; tipo: TipoDeCancha; inicio: Date; fin: Date },
): Promise<OtraCancha[]> {
  try {
    const { tipo, inicio, fin } = rango;
    const { canchas } = await canchasDelRango.ejecutar({ tipo, inicio, fin });
    return canchas
      .filter(
        ({ id, estado }) => estado === 'DISPONIBLE' && id !== rango.canchaId,
      )
      .map(({ id, nombre }) => ({ id, nombre }));
  } catch {
    // Las sugerencias no deben tapar el aviso del turno ocupado.
    return [];
  }
}

/**
 * El aviso de un pedido que ya no se puede separar, con el mapa de ahora: qué horas se ocuparon
 * y en qué otras canchas del mismo tipo sigue libre todo el rango. Si el mapa no lo explica,
 * devuelve el aviso que llegó.
 */
export async function avisoDeTurnosOcupados(
  de: { turnos: TurnosDelLocal; canchasDelRango: CanchasDelRango },
  pedido: TurnosPedidos,
  error: TurnoNoDisponibleError,
): Promise<TurnoNoDisponibleError> {
  const delDia = await de.turnos.delDia(pedido.canchaId, pedido.fecha);
  const desde =
    delDia?.findIndex((turno) => turno.desde === pedido.desde) ?? -1;
  if (!delDia || desde < 0) return error;
  const pedidos = delDia.slice(desde, desde + pedido.turnos);
  const ocupados = pedidos.filter((turno) => !turno.libre);
  const otrasCanchas = await otrasCanchasLibres(de.canchasDelRango, {
    canchaId: pedido.canchaId,
    tipo: pedidos[0].cancha.tipo,
    inicio: pedidos[0].inicio,
    fin: pedidos[pedidos.length - 1].fin,
  });
  // Si el mapa aún no ve quién ganó la carrera, el aviso nombra todas las horas pedidas.
  const horas = (ocupados.length > 0 ? ocupados : pedidos).map((t) => t.desde);
  return new TurnosOcupadosError(horas, pedido.turnos, otrasCanchas);
}
