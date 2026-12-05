import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';
import type { PorcentajeDeAdelanto } from '../../adelanto/api-adelanto';
import {
  DIAS_DE_LA_SEMANA,
  type HorarioSemanal,
} from '../../horario/api-horario';
import { type Tarifa, turnosConPrecio } from '../../tarifas/api-tarifas';

export interface TarifaDelClub {
  tipo: TipoDeCancha;
  precioDia: string;
  precioNoche: string;
  duracionDelTurnoHoras: number;
  /** Adelanto mínimo de un turno completo de día y de noche; nulo sin adelanto guardado. */
  adelantoDia: string | null;
  adelantoNoche: string | null;
  /** Algún turno del horario vigente empieza de día y termina de noche, y se cobra en proporción. */
  cruzaLaNoche: boolean;
}

function algunTurnoCruzaLaNoche(
  tarifa: Tarifa,
  horario: HorarioSemanal | undefined,
): boolean {
  if (!horario) return false;
  return DIAS_DE_LA_SEMANA.some((dia) => {
    const delDia = turnosConPrecio(horario, dia, tarifa);
    return (
      delDia.estado === 'ABIERTO' &&
      delDia.turnos.some((turno) => turno.tramos.length > 1)
    );
  });
}

/** La tarifa vigente de un tipo como se muestra al público, con su adelanto y si cruza la noche. */
export function tarifaDelClub(
  tarifa: Tarifa,
  horario?: HorarioSemanal,
  porcentaje?: PorcentajeDeAdelanto,
): TarifaDelClub {
  return {
    tipo: tarifa.tipo,
    precioDia: tarifa.precioDia.enSoles(),
    precioNoche: tarifa.precioNoche.enSoles(),
    duracionDelTurnoHoras: tarifa.duracion.horas,
    adelantoDia: porcentaje?.adelantoDe(tarifa.precioDia).enSoles() ?? null,
    adelantoNoche: porcentaje?.adelantoDe(tarifa.precioNoche).enSoles() ?? null,
    cruzaLaNoche: algunTurnoCruzaLaNoche(tarifa, horario),
  };
}
