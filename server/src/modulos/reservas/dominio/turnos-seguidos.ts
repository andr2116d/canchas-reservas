import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { TurnoNoDisponibleError } from './turno-no-disponible.error';

/** Un turno del día en una cancha, como lo muestra el mapa. */
export interface TurnoDeLaCancha {
  desde: string;
  hasta: string;
  libre: boolean;
}

/** «las 18:00», «las 18:00 y las 20:00», «las 18:00, las 19:00 y las 20:00». */
function horasEnTexto(horas: string[]): string {
  const conArticulo = horas.map((hora) => `las ${hora}`);
  if (conArticulo.length === 1) return conArticulo[0];
  return `${conArticulo.slice(0, -1).join(', ')} y ${conArticulo.at(-1)}`;
}

/** Otra cancha del mismo tipo libre durante todo el rango pedido. */
export interface OtraCancha {
  id: number;
  nombre: string;
}

/**
 * Algún turno pedido ya no está libre: se dice cuáles y, si se sabe, en qué otras canchas del
 * mismo tipo sí está libre todo el rango. Con un solo turno pedido, el aviso es el de siempre.
 */
export class TurnosOcupadosError extends TurnoNoDisponibleError {
  constructor(
    readonly ocupados: string[],
    readonly pedidos: number,
    otrasCanchas: OtraCancha[] = [],
  ) {
    super(pedidos === 1 ? undefined : TurnosOcupadosError.mensaje(ocupados), {
      ocupados,
      otrasCanchas,
    });
  }

  private static mensaje(ocupados: string[]): string {
    const cuales =
      ocupados.length === 1
        ? `El turno de ${horasEnTexto(ocupados)} ya no está libre.`
        : `Los turnos de ${horasEnTexto(ocupados)} ya no están libres.`;
    return `${cuales} Elige otro horario u otra cancha.`;
  }

  /** El mismo aviso, con las canchas donde el rango entero sigue libre. */
  conOtrasCanchas(otrasCanchas: OtraCancha[]): TurnosOcupadosError {
    return new TurnosOcupadosError(this.ocupados, this.pedidos, otrasCanchas);
  }
}

/** Cuántos turnos siguen sin hueco desde el turno `inicio` (él incluido). */
function seguidosDesde(turnos: TurnoDeLaCancha[], inicio: number): number {
  let cantidad = 1;
  while (
    turnos[inicio + cantidad]?.desde === turnos[inicio + cantidad - 1].hasta
  )
    cantidad++;
  return cantidad;
}

/**
 * Los turnos de una reserva: el elegido y los que le siguen sin hueco en la misma cancha, todos
 * libres. Se separan todos o ninguno; si no caben hasta el cierre o alguno está ocupado, lo dice.
 */
export function elegirTurnosSeguidos<T extends TurnoDeLaCancha>(
  delDia: T[],
  desde: string,
  cantidad: number,
): T[] {
  if (!Number.isInteger(cantidad) || cantidad < 1)
    throw new ReglaInvalidaError({
      turnos: 'Elige cuántos turnos seguidos, desde 1.',
    });
  const inicio = delDia.findIndex((turno) => turno.desde === desde);
  if (inicio < 0) throw new TurnosOcupadosError([desde], cantidad);
  const caben = seguidosDesde(delDia, inicio);
  if (cantidad > caben)
    throw new ReglaInvalidaError({
      turnos: `Desde las ${desde} hay ${caben === 1 ? '1 turno' : `${caben} turnos`} hasta el cierre.`,
    });
  const elegidos = delDia.slice(inicio, inicio + cantidad);
  const ocupados = elegidos.filter((turno) => !turno.libre);
  if (ocupados.length > 0)
    throw new TurnosOcupadosError(
      ocupados.map((turno) => turno.desde),
      cantidad,
    );
  return elegidos;
}
