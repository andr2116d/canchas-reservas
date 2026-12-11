import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  validarCobroPresencial,
  type CobroSolicitado,
} from '../../../compartido/dominio/cobro';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  turnoContiguo,
  type ConsultarDisponibilidadUseCase,
  type TurnoContiguo,
} from '../../disponibilidad/api-disponibilidad';
import { validarContinuacion } from '../dominio/continuacion-del-turno';
import type { AvisosDeReserva } from './avisos-de-reserva.port';
import type {
  RegistroDeContinuacion,
  ReservaParaContinuar,
} from './registro-de-continuacion.port';

interface PedidoDeContinuacion {
  canchaId: number;
  inicio: string;
  fin: string;
  precio: string;
  cobro: CobroSolicitado;
}

interface DependenciasDeContinuacion {
  registro: RegistroDeContinuacion;
  mapa: Pick<ConsultarDisponibilidadUseCase, 'ejecutar'>;
  avisos: Pick<AvisosDeReserva, 'reservaVencida'>;
  reloj: Reloj;
}

function vistaDelTurno({ cancha, inicio, fin, precio }: TurnoContiguo) {
  return {
    cancha: cancha.nombre,
    canchaId: cancha.id,
    inicio,
    fin,
    desde: horaEnLima(inicio),
    hasta: fechaEnLima(fin) === fechaEnLima(inicio) ? horaEnLima(fin) : '24:00',
    precio,
  };
}

/** Cotiza el siguiente turno de la misma cancha y lo agrega a la reserva al cobrarlo completo. */
export class ContinuarTurnoUseCase {
  constructor(private readonly de: DependenciasDeContinuacion) {}

  async consultar(codigo: string) {
    const { reserva, turno } = await this.consultaDelTurno(codigo);
    return {
      ...vistaDelTurno(turno),
      titularTieneDocumento: reserva.titularTieneDocumento,
    };
  }

  async confirmar(
    codigo: string,
    personalId: number,
    pedido: PedidoDeContinuacion,
  ) {
    const { reserva: leida, turno } = await this.consultaDelTurno(
      codigo,
      pedido,
    );
    const resultado = await this.de.registro.continuar(
      codigo,
      personalId,
      (reserva) => this.decidir(reserva, leida, turno, pedido),
    );
    await Promise.all(
      resultado.expiradas.map(({ codigo, titularId }) =>
        this.de.avisos.reservaVencida(codigo, titularId),
      ),
    );
    return vistaDelTurno(resultado.turno);
  }

  private decidir(
    reserva: ReservaParaContinuar,
    leida: ReservaParaContinuar,
    turno: TurnoContiguo,
    pedido: PedidoDeContinuacion,
  ) {
    if (
      reserva.fin.getTime() !== leida.fin.getTime() ||
      reserva.canchaId !== leida.canchaId
    )
      throw new ConflictoError(
        'La reserva cambió. Vuelve a consultar el siguiente turno.',
        {},
      );
    const ahora = this.de.reloj.ahora();
    validarContinuacion({
      reserva,
      turno,
      ahora,
      tolerancia: reserva.tolerancia,
    });
    if (
      reserva.horarioId !== leida.horarioId ||
      reserva.tarifaId !== leida.tarifaId ||
      pedido.fin !== turno.fin.toISOString() ||
      pedido.precio !== turno.precio
    )
      throw new ConflictoError(
        'El horario o el precio cambió. Revisa el siguiente turno antes de cobrar.',
        {},
      );
    const precio = Monto.crear(turno.precio);
    const cobro = validarCobroPresencial(pedido.cobro, (monto) => {
      if (monto.centimos !== precio.centimos)
        throw new ValorInvalidoError(
          `Cobra el precio completo del turno, S/ ${turno.precio}.`,
        );
    });
    return { turno, cobro, ahora };
  }

  private async consultaDelTurno(
    codigo: string,
    esperado?: Pick<PedidoDeContinuacion, 'inicio' | 'canchaId'>,
  ) {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const reserva = await this.de.registro.buscar(codigo);
    if (!reserva) throw new ReservaNoEncontradaError();
    if (
      esperado &&
      (esperado.inicio !== reserva.fin.toISOString() ||
        esperado.canchaId !== reserva.canchaId)
    )
      throw new ConflictoError(
        'La reserva cambió. Vuelve a consultar el siguiente turno.',
        {},
      );
    const turno = await this.elegirTurno(reserva, this.de.reloj.ahora());
    return { reserva, turno };
  }

  private async elegirTurno(reserva: ReservaParaContinuar, ahora: Date) {
    const fecha = fechaEnLima(reserva.inicio);
    // No se consulta el mapa de un día fuera del rango vigente.
    const mapa =
      fecha === fechaEnLima(ahora) && (await this.de.mapa.ejecutar(fecha));
    const turno = mapa
      ? turnoContiguo(mapa, reserva.canchaId, reserva.fin)
      : undefined;
    return validarContinuacion({
      reserva,
      turno,
      ahora,
      tolerancia: reserva.tolerancia,
    });
  }
}
