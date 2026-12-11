import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  opcional,
  leerPagina,
} from '../../../compartido/dominio/consulta-paginada';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import {
  saldoDeLaReserva,
  seCobraElSaldo,
} from '../dominio/cuentas-de-la-reserva';
import { estadoALaVista, horaDeFin } from '../dominio/reserva-a-la-vista';
import type { EstadoDeReserva } from '../dominio/reserva.repository';
import type { PagosDeReservas } from './pagos-de-reservas.port';
import type {
  ReservaDelTitular,
  ReservasDelTitular,
} from './reservas-del-titular.port';

const POR_PAGINA = 10;

/** Una reserva en la lista de su titular. */
export interface ReservaEnMiLista {
  codigo: string;
  estado: EstadoDeReserva;
  cancha: ReservaDelTitular['cancha'];
  fecha: string;
  desde: string;
  hasta: string;
  precio: string;
  saldo: string;
}

/** «Mis reservas», con la hora del server y cuándo cambia sola la lista. */
export interface MisReservas {
  proximas: ReservaEnMiLista[];
  historial: {
    reservas: ReservaEnMiLista[];
    total: number;
    pagina: number;
    porPagina: number;
  };
  ahora: Date;
  proximoCambio: Date | null;
}

/** Una próxima cambia sola al vencer sin pago o al terminar su turno, lo que llegue antes. */
function cuandoCambia({ estado, venceEn, fin }: ReservaDelTitular): Date {
  return estado === 'PENDIENTE_DE_PAGO' && venceEn && venceEn < fin
    ? venceEn
    : fin;
}

function primerCambio(proximas: ReservaDelTitular[]): Date | null {
  const momentos = proximas.map((reserva) => cuandoCambia(reserva).getTime());
  return momentos.length > 0 ? new Date(Math.min(...momentos)) : null;
}

/** Las reservas del titular en Próximas e Historial; nunca las de otra persona. */
export class ListarMisReservasUseCase {
  constructor(
    private readonly reservas: ReservasDelTitular,
    private readonly pagos: PagosDeReservas,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    titularId: number,
    consulta: { pagina?: string },
  ): Promise<MisReservas> {
    const { pagina } = validarCampos({
      pagina: () => opcional(consulta.pagina, leerPagina) ?? 1,
    });
    const ahora = this.reloj.ahora();
    const [proximas, historial] = await Promise.all([
      this.reservas.proximas(titularId, ahora),
      this.reservas.historial(titularId, ahora, {
        pagina,
        porPagina: POR_PAGINA,
      }),
    ]);
    const pagado = await this.pagos.pagadoPor(
      [...proximas, ...historial.reservas].map(({ id }) => id),
    );
    const aLaLista = (reserva: ReservaDelTitular) =>
      enMiLista(
        reserva,
        pagado.get(reserva.id) ?? Monto.desdeCentimos(0),
        ahora,
      );
    return {
      proximas: proximas.map(aLaLista),
      historial: {
        reservas: historial.reservas.map(aLaLista),
        total: historial.total,
        pagina,
        porPagina: POR_PAGINA,
      },
      ahora,
      proximoCambio: primerCambio(proximas),
    };
  }
}

function enMiLista(
  reserva: ReservaDelTitular,
  pagado: Monto,
  ahora: Date,
): ReservaEnMiLista {
  const estado = estadoALaVista(reserva, ahora);
  return {
    codigo: reserva.codigo,
    estado,
    cancha: reserva.cancha,
    fecha: fechaEnLima(reserva.inicio),
    desde: horaEnLima(reserva.inicio),
    hasta: horaDeFin(reserva),
    precio: reserva.precio.enSoles(),
    saldo: seCobraElSaldo(estado)
      ? saldoDeLaReserva(reserva.precio, pagado).enSoles()
      : '0.00',
  };
}
