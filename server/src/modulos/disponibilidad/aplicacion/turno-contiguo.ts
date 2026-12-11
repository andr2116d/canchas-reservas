import { momentoEnLima } from '../../../compartido/dominio/momento-en-lima';
import type { MapaDelDia } from './consultar-disponibilidad.use-case';

/** El turno vendible que empieza justo al terminar una reserva, en la misma cancha. */
export function turnoContiguo(
  mapa: Pick<MapaDelDia, 'fecha' | 'tipos'>,
  canchaId: number,
  inicio: Date,
) {
  for (const tipo of mapa.tipos) {
    if (tipo.estado !== 'CON_TURNOS') continue;
    const cancha = tipo.canchas.find(({ id }) => id === canchaId);
    if (!cancha) continue;
    const turno = tipo.turnos.find(
      (t) => t.inicio.getTime() === inicio.getTime(),
    );
    const estado = turno?.canchas.find((c) => c.canchaId === canchaId)?.estado;
    if (!turno || (estado !== 'DISPONIBLE' && estado !== 'YA_EMPEZO')) return;
    const { precio, adelanto, hasta } = turno;
    return {
      cancha: { ...cancha, tipo: tipo.tipo },
      inicio,
      fin: momentoEnLima(mapa.fecha, hasta),
      precio,
      adelanto,
      estado,
    };
  }
}

export type TurnoContiguo = NonNullable<ReturnType<typeof turnoContiguo>>;
