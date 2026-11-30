import { Injectable } from '@nestjs/common';
import { HoraDelDia } from '../../../../compartido/dominio/hora-del-dia.value-object';
import { ConsultarDisponibilidadUseCase } from '../../../disponibilidad/api-disponibilidad';
import type {
  CanchaParaElTurno,
  CanchasDelTurno,
  CanchasParaReubicar,
  MotivoDeNoDisponible,
  TurnoParaReubicar,
} from '../../aplicacion/canchas-para-reubicar.port';

const SIN_CANCHAS: CanchasDelTurno = { necesitaLuz: false, canchas: [] };

/** Los estados del mapa que impiden usar la cancha. `DISPONIBLE` y `YA_EMPEZO` (nada la ocupa) sirven. */
const NO_SIRVE: Record<string, MotivoDeNoDisponible> = {
  PENDIENTE: 'OCUPADA',
  OCUPADO: 'OCUPADA',
  MANTENIMIENTO: 'EN_MANTENIMIENTO',
  SIN_LUZ: 'SIN_LUZ',
};

const minutos = (hora: string) => HoraDelDia.crearHastaMedianoche(hora).minutos;

/**
 * Pregunta al mismo mapa que ve el jugador qué canchas del tipo están libres en el turno, con
 * sus reglas: operativas, sin bloqueo que lo toque (aunque sea en parte), con luz si llega a la
 * noche y sin otra reserva. Un turno que ya empezó cuenta como libre si nada lo ocupa.
 */
@Injectable()
export class MapaCanchasParaReubicarAdapter implements CanchasParaReubicar {
  constructor(private readonly mapaDelDia: ConsultarDisponibilidadUseCase) {}

  async delTurno({
    tipo,
    fecha,
    desde,
    hasta,
  }: TurnoParaReubicar): Promise<CanchasDelTurno> {
    const mapa = await this.mapaDelDia.ejecutar(fecha);
    const delTipo = mapa.tipos.find((otro) => otro.tipo === tipo);
    if (delTipo?.estado !== 'CON_TURNOS') return SIN_CANCHAS;
    // Si el horario o la tarifa cambiaron y ese turno ya no existe, no hay con qué comparar.
    const turno = delTipo.turnos.find(
      (otro) => otro.desde === desde && otro.hasta === hasta,
    );
    if (!turno) return SIN_CANCHAS;
    const canchas = delTipo.canchas.map((cancha): CanchaParaElTurno => {
      const estado = turno.canchas.find(
        ({ canchaId }) => canchaId === cancha.id,
      )?.estado;
      return {
        ...cancha,
        noDisponible: estado ? (NO_SIRVE[estado] ?? null) : 'OCUPADA',
      };
    });
    return {
      necesitaLuz: minutos(hasta) > minutos(delTipo.inicioDeLaNoche),
      canchas,
    };
  }
}
