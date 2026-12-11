import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  AgendaDelLocalDePrueba,
  CANCHA_2,
  PagosDePrueba,
  unaReservaDeLaAgenda,
} from '../../../../test/reservas/dobles/agenda-del-local-de-prueba';
import type { ReservaDeLaAgenda } from './agenda-del-local.port';
import { ConsultarAgendaUseCase } from './consultar-agenda.use-case';

// El reloj de prueba marca el 22 de noviembre de 2026 a las 05:00 de Lima.
const A_LAS = (hora: string) => new Date(`2026-11-22T${hora}:00.000-05:00`);

function crearAgenda(reservas: ReservaDeLaAgenda[]) {
  return new ConsultarAgendaUseCase(
    new AgendaDelLocalDePrueba(reservas),
    new PagosDePrueba(new Map()),
    new RelojDePrueba(),
  );
}

const reubica = (turno: { acciones: string[] }) =>
  turno.acciones.includes('REUBICAR');

describe('ConsultarAgendaUseCase: reubicar', () => {
  it('recepción y administración reubican solo reservas pendientes de pago o confirmadas, nunca en juego', async () => {
    const pendiente = unaReservaDeLaAgenda({
      estado: 'PENDIENTE_DE_PAGO',
      venceEn: A_LAS('05:10'),
      cancha: CANCHA_2,
    });
    const confirmada = unaReservaDeLaAgenda({
      estado: 'CONFIRMADA',
      inicio: A_LAS('05:30'),
      fin: A_LAS('06:30'),
    });
    const enJuego = unaReservaDeLaAgenda({
      estado: 'EN_JUEGO',
      inicio: A_LAS('04:30'),
      fin: A_LAS('05:30'),
    });
    const agenda = crearAgenda([pendiente, confirmada, enJuego]);

    const deRecepcion = await agenda.ejecutar({}, true);
    const deAdministracion = await agenda.ejecutar({}, false, true);

    // Orden por hora: enJuego (04:30), confirmada (05:30), pendiente (19:00).
    expect(deRecepcion.turnos.map(reubica)).toEqual([false, true, true]);
    expect(deAdministracion.turnos.map(reubica)).toEqual([false, true, true]);
  });

  it('una reserva que no está pendiente de pago ni confirmada no se reubica', async () => {
    const agenda = crearAgenda(
      (['EN_JUEGO', 'EXPIRADA', 'CANCELADA', 'AUSENTE', 'FINALIZADA'] as const).map(
        (estado) => unaReservaDeLaAgenda({ estado }),
      ),
    );

    const { turnos } = await agenda.ejecutar({}, true, true);

    expect(turnos.map(reubica)).toEqual([false, false, false, false, false]);
  });

  it('al terminar el turno ya no se reubica', async () => {
    const terminada = unaReservaDeLaAgenda({
      estado: 'CONFIRMADA',
      inicio: A_LAS('03:00'),
      fin: A_LAS('04:30'),
      cancha: CANCHA_2,
    });
    const enCurso = unaReservaDeLaAgenda({
      estado: 'CONFIRMADA',
      inicio: A_LAS('04:00'),
      fin: A_LAS('05:30'),
    });
    const agenda = crearAgenda([terminada, enCurso]);

    const { turnos } = await agenda.ejecutar({}, true);

    expect(turnos.map(reubica)).toEqual([false, true]);
  });

  it('la agenda cambia sola cuando el turno termina y deja de ofrecer reubicar', async () => {
    const agenda = crearAgenda([
      unaReservaDeLaAgenda({
        estado: 'CONFIRMADA',
        inicio: A_LAS('04:00'),
        fin: A_LAS('05:30'),
      }),
    ]);

    const { proximoCambio } = await agenda.ejecutar({}, false, true);

    expect(proximoCambio).toEqual(A_LAS('05:30'));
  });
});
