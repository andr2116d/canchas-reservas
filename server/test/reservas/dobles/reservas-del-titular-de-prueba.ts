import type {
  ReservaDelTitular,
  ReservasDelTitular,
} from '../../../src/modulos/reservas/aplicacion/reservas-del-titular.port';
import { seccionDeLaReserva } from '../../../src/modulos/reservas/dominio/seccion-de-la-reserva';

/** Las reservas de cada titular en memoria, repartidas con la misma regla que la base. */
export class ReservasDelTitularDePrueba implements ReservasDelTitular {
  constructor(
    readonly reservas: (ReservaDelTitular & { titularId: number })[] = [],
  ) {}

  proximas(titularId: number, ahora: Date): Promise<ReservaDelTitular[]> {
    return Promise.resolve(
      this.de(titularId, ahora, 'PROXIMAS').sort(
        (a, b) => a.inicio.getTime() - b.inicio.getTime(),
      ),
    );
  }

  historial(
    titularId: number,
    ahora: Date,
    { pagina, porPagina }: { pagina: number; porPagina: number },
  ) {
    const todas = this.de(titularId, ahora, 'HISTORIAL').sort(
      (a, b) => b.inicio.getTime() - a.inicio.getTime(),
    );
    const desde = (pagina - 1) * porPagina;
    return Promise.resolve({
      reservas: todas.slice(desde, desde + porPagina),
      total: todas.length,
    });
  }

  private de(titularId: number, ahora: Date, seccion: string) {
    return this.reservas.filter(
      (reserva) =>
        reserva.titularId === titularId &&
        seccionDeLaReserva(reserva, ahora) === seccion,
    );
  }
}
