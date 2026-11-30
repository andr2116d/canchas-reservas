import { RelojDePrueba } from '../../compartido/dobles/reloj-de-prueba';
import type {
  CanchaParaElTurno,
  CanchasDelTurno,
} from '../../../src/modulos/reservas/aplicacion/canchas-para-reubicar.port';
import {
  type ReservaParaReubicar,
  ReubicarReservaUseCase,
} from '../../../src/modulos/reservas/aplicacion/reubicar-reserva.use-case';
import {
  CanchasParaReubicarDePrueba,
  RegistroDeReubicacionesDePrueba,
} from '../dobles/reubicaciones-de-prueba';
import { AvisosDeReservaDePrueba } from '../dobles/puertos-de-reserva-de-prueba';

// El reloj de prueba marca el 22 de noviembre de 2026 a las 05:00 de Lima.
export const A_LAS = (hora: string) =>
  new Date(`2026-11-22T${hora}:00.000-05:00`);
export const CODIGO = '7K3Q9X';
export const MOTIVO = 'Se rompió el arco de la Cancha 1.';

/** Una reserva confirmada de 05:30 a 06:30 en la Cancha 1 (fútbol 5). */
export function unaReserva(
  cambios: Partial<ReservaParaReubicar> = {},
): ReservaParaReubicar {
  return {
    codigo: CODIGO,
    titularId: 7,
    estado: 'CONFIRMADA',
    inicio: A_LAS('05:30'),
    fin: A_LAS('06:30'),
    venceEn: null,
    cancha: { id: 1, nombre: 'Cancha 1', tipo: 'FUTBOL_5' },
    cliente: 'Lucía Ramos Vega',
    ...cambios,
  };
}

export const cancha = (
  id: number,
  cambios: Partial<CanchaParaElTurno> = {},
): CanchaParaElTurno => ({
  id,
  nombre: `Cancha ${id}`,
  tieneIluminacion: true,
  noDisponible: null,
  ...cambios,
});

/** La actual, una libre, una sin luz, una ocupada y una en mantenimiento. */
export const TODAS: CanchasDelTurno = {
  necesitaLuz: false,
  canchas: [
    cancha(1),
    cancha(2),
    cancha(3, { tieneIluminacion: false, noDisponible: 'SIN_LUZ' }),
    cancha(4, { noDisponible: 'OCUPADA' }),
    cancha(5, { noDisponible: 'EN_MANTENIMIENTO' }),
  ],
};

/** Otra persona cancela la reserva entre la consulta del caso de uso y el cambio de cancha. */
export class RegistroQueCambiaAlReubicar extends RegistroDeReubicacionesDePrueba {
  override reubicar(
    ...[codigo, pedido, exigir]: Parameters<
      RegistroDeReubicacionesDePrueba['reubicar']
    >
  ) {
    this.reserva = { ...unaReserva(), estado: 'CANCELADA' };
    return super.reubicar(codigo, pedido, exigir);
  }
}

export function crear(
  reserva: ReservaParaReubicar = unaReserva(),
  canchas: CanchasDelTurno = TODAS,
) {
  const registro = new RegistroDeReubicacionesDePrueba(reserva);
  const disponibles = new CanchasParaReubicarDePrueba(canchas);
  const avisos = new AvisosDeReservaDePrueba();
  const reloj = new RelojDePrueba();
  const reubicar = new ReubicarReservaUseCase(
    registro,
    disponibles,
    avisos,
    reloj,
  );
  return { reubicar, registro, disponibles, avisos, reloj };
}
