import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { HoraDelDia } from '../../../compartido/dominio/hora-del-dia.value-object';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';
import {
  diaDeLaSemanaDe,
  type HorarioRepository,
} from '../../horario/api-horario';
import { type EstadoDelTurno, estadoDelTurno } from '../dominio/estado-del-turno';
import type { OcupacionDelDia } from './ocupacion-del-dia.port';

export interface CanchaDelRango {
  id: number;
  nombre: string;
  tieneIluminacion: boolean;
  /** Cómo está la cancha en ese rango, con las mismas reglas que el mapa de turnos. */
  estado: EstadoDelTurno;
}

export interface CanchasDelRango {
  /** El rango llega a la noche: una cancha sin luz no sirve. */
  necesitaLuz: boolean;
  /** Las canchas operativas del tipo, cada una con su estado en el rango. */
  canchas: CanchaDelRango[];
}

export interface DependenciasDelRango {
  horarios: Pick<HorarioRepository, 'vigente'>;
  ocupacion: OcupacionDelDia;
  reloj: Reloj;
}

const MINUTOS_DEL_DIA = 24 * 60;

/** Los minutos en que termina el rango, contados desde la medianoche del día en que empieza. */
function minutosDeFin(inicio: Date, fin: Date): number {
  if (fechaEnLima(fin) > fechaEnLima(inicio)) return MINUTOS_DEL_DIA;
  return HoraDelDia.crearHastaMedianoche(horaEnLima(fin)).minutos;
}

/**
 * Cómo están las canchas de un tipo en un rango cualquiera, no solo en un turno de la cuadrícula
 * de hoy: así una reserva hecha con un horario o una duración que después cambiaron se sigue
 * pudiendo comparar. Usa las mismas reglas del mapa: operativa, sin bloqueo que toque el rango,
 * con luz si llega a la noche y sin otra reserva.
 */
export class ConsultarCanchasDelRangoUseCase {
  constructor(private readonly de: DependenciasDelRango) {}

  async ejecutar(rango: {
    tipo: TipoDeCancha;
    inicio: Date;
    fin: Date;
  }): Promise<CanchasDelRango> {
    const { tipo, inicio, fin } = rango;
    const [canchas, ocupacion, horario] = await Promise.all([
      this.de.ocupacion.canchasOperativas(),
      this.de.ocupacion.entre(inicio, fin),
      this.de.horarios.vigente(),
    ]);
    // Sin horario no se sabe cuándo empieza la noche: se pide luz, que es lo más seguro.
    const necesitaLuz = horario
      ? minutosDeFin(inicio, fin) >
        horario.horario.inicioDeLaNocheDel(
          diaDeLaSemanaDe(fechaEnLima(inicio)),
        ).minutos
      : true;
    const conocida = { ...ocupacion, ahora: this.de.reloj.ahora() };
    return {
      necesitaLuz,
      canchas: canchas
        .filter((cancha) => cancha.tipo === tipo)
        .map(({ id, nombre, tieneIluminacion }) => ({
          id,
          nombre,
          tieneIluminacion,
          estado: estadoDelTurno(
            {
              canchaId: id,
              inicio,
              fin,
              necesitaLuzSinTenerla: necesitaLuz && !tieneIluminacion,
            },
            conocida,
          ),
        })),
    };
  }
}
