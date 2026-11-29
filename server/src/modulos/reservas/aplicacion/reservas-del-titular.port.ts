import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';
import type { EstadoDeReserva } from '../dominio/reserva.repository';

export const RESERVAS_DEL_TITULAR = Symbol('RESERVAS_DEL_TITULAR');

/** Una reserva del titular, con lo que hace falta para listarla. */
export interface ReservaDelTitular {
  id: number;
  codigo: string;
  estado: EstadoDeReserva;
  inicio: Date;
  fin: Date;
  venceEn: Date | null;
  cancha: { nombre: string; tipo: TipoDeCancha; tieneIluminacion: boolean };
  precio: Monto;
}

/** Las reservas de un titular, repartidas como `seccionDeLaReserva`. */
export interface ReservasDelTitular {
  /** Las que ocupan su turno y no terminaron, de la más cercana a la más lejana. */
  proximas(titularId: number, ahora: Date): Promise<ReservaDelTitular[]>;

  /** Las demás, de la más reciente a la más antigua, de a `porPagina`. */
  historial(
    titularId: number,
    ahora: Date,
    pagina: { pagina: number; porPagina: number },
  ): Promise<{ reservas: ReservaDelTitular[]; total: number }>;
}
