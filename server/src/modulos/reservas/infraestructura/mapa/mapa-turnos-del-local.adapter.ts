import { Injectable } from '@nestjs/common';
import { momentoEnLima } from '../../../../compartido/dominio/momento-en-lima';
import { ConsultarDisponibilidadUseCase } from '../../../disponibilidad/api-disponibilidad';
import type {
  TurnoDelLocal,
  TurnosDelLocal,
} from '../../aplicacion/turnos-del-local.port';

/** Lee los turnos del mismo mapa que ve el jugador, con sus reglas, precio y estado. */
@Injectable()
export class MapaTurnosDelLocalAdapter implements TurnosDelLocal {
  constructor(private readonly mapaDelDia: ConsultarDisponibilidadUseCase) {}

  async delDia(
    canchaId: number,
    fecha: string,
  ): Promise<TurnoDelLocal[] | undefined> {
    const mapa = await this.mapaDelDia.ejecutar(fecha);
    for (const tipo of mapa.tipos) {
      const cancha = tipo.canchas.find((c) => c.id === canchaId);
      if (!cancha || tipo.estado !== 'CON_TURNOS') continue;
      return tipo.turnos.map((turno) => ({
        cancha: { ...cancha, tipo: tipo.tipo },
        fecha: mapa.fecha,
        desde: turno.desde,
        hasta: turno.hasta,
        inicio: turno.inicio,
        fin: momentoEnLima(mapa.fecha, turno.hasta),
        precio: turno.precio,
        adelanto:
          turno.adelanto && mapa.adelanto !== null
            ? { monto: turno.adelanto, porcentaje: mapa.adelanto }
            : null,
        libre:
          turno.canchas.find((c) => c.canchaId === canchaId)?.estado ===
          'DISPONIBLE',
      }));
    }
    return undefined;
  }
}
