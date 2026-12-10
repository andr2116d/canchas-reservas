import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  fechaEnLima,
  horaEnLima,
  momentoEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import type { HorarioSemanal } from '../dominio/horario-semanal';
import {
  decidirGuardado,
  type HorarioGuardado,
} from '../dominio/guardado-del-horario';
import type { HorarioRepository } from '../dominio/horario.repository';
import {
  type ReservaFueraDeHorario,
  ReservasFueraDeHorarioError,
} from '../dominio/reservas-fuera-de-horario.error';
import { construirHorario, type DatosDelHorario } from './construir-horario';
import type {
  ReservaPorJugar,
  ReservasPorJugar,
} from './reservas-por-jugar.port';
import { aVista, type VistaDeHorario } from './vista-de-horario';

export type { DatosDelHorario };

const MS_POR_MINUTO = 60 * 1000;

/** Una reserva en la fecha y las horas de Lima; un turno que termina a medianoche llega a 24:00. */
function enLima({ inicio, fin, titular, ...reserva }: ReservaPorJugar) {
  const fecha = fechaEnLima(inicio);
  const medianoche = momentoEnLima(fecha, '00:00').getTime();
  const minutos = (momento: Date) =>
    (momento.getTime() - medianoche) / MS_POR_MINUTO;
  const vista: ReservaFueraDeHorario = {
    ...reserva,
    fecha,
    desde: horaEnLima(inicio),
    hasta: minutos(fin) === 1440 ? '24:00' : horaEnLima(fin),
    titular: titular.nombre,
    celular: titular.celular,
  };
  return { vista, desde: minutos(inicio), hasta: minutos(fin) };
}

/** El horario como se escribió, la versión sobre la que se editó y si se confirma dejar reservas fuera. */
export interface PedidoDelHorario extends DatosDelHorario {
  versionLeida: number | null;
  confirmar?: boolean;
}

/**
 * Define el horario de atención de la semana. Rige desde que se guarda; guardar el mismo horario
 * no es un cambio y no pisa el que otra persona guardó mientras se editaba. Si deja reservas por
 * jugar fuera, pide confirmar: no se anulan.
 */
export class DefinirHorarioUseCase {
  constructor(
    private readonly horarios: Pick<
      HorarioRepository,
      'vigente' | 'guardarSegun'
    >,
    private readonly reservas: ReservasPorJugar,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    pedido: PedidoDelHorario,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDeHorario }> {
    const horario = construirHorario(pedido);
    const ahora = this.reloj.ahora();
    const decidir = (actual: HorarioGuardado | undefined) =>
      decidirGuardado(actual, { horario, versionLeida: pedido.versionLeida });
    // Primero la versión: no se pide confirmar reservas fuera de un horario que no se guardaría.
    const nuevo = decidir(await this.horarios.vigente());
    const fuera = nuevo ? await this.fueraDelHorario(horario, ahora) : [];
    if (fuera.length > 0 && pedido.confirmar !== true)
      throw new ReservasFueraDeHorarioError(fuera);
    const { cambio, vigente } = await this.horarios.guardarSegun(
      decidir,
      { id: administradorId, en: ahora },
      fuera.map((reserva) => reserva.codigo),
    );
    // Sin horario por defecto, un guardado que no lanza siempre deja una versión vigente.
    if (!vigente) throw new Error('El horario quedó sin versión vigente.');
    return { cambio, vigente: aVista(vigente) };
  }

  /** Las reservas por jugar que el horario nuevo ya no atiende. */
  private async fueraDelHorario(
    horario: HorarioSemanal,
    ahora: Date,
  ): Promise<ReservaFueraDeHorario[]> {
    return (await this.reservas.desde(ahora))
      .map(enLima)
      .filter(
        ({ vista, desde, hasta }) =>
          !horario.atiende(vista.fecha, desde, hasta),
      )
      .map(({ vista }) => vista);
  }
}
