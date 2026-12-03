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
  it('solo recepción reubica, y una reserva que espera su turno o lo juega', async () => {
    const pendiente = unaReservaDeLaAgenda({
      estado: 'PENDIENTE_DE_PAGO',
      venceEn: A_LAS('05:10'),
      cancha: CANCHA_2,
    });
    const enJuego = unaReservaDeLaAgenda({
      estado: 'EN_JUEGO',
      inicio: A_LAS('04:30'),
      fin: A_LAS('05:30'),
    });
    const agenda = crearAgenda([pendiente, enJuego]);

    const deRecepcion = await agenda.ejecutar({}, true);
    const deAdministracion = await agenda.ejecutar({}, false, true);

    expect(deRecepcion.turnos.map(reubica)).toEqual([true, true]);
    expect(deAdministracion.turnos.map(reubica)).toEqual([false, false]);
  });

  it('una reserva que no espera su turno ni lo juega no se reubica', async () => {
    const agenda = crearAgenda(
      (['EXPIRADA', 'CANCELADA', 'AUSENTE', 'FINALIZADA'] as const).map(
        (estado) => unaReservaDeLaAgenda({ estado }),
      ),
    );

    const { turnos } = await agenda.ejecutar({}, true, true);

    expect(turnos.map(reubica)).toEqual([false, false, false, false]);
  });

  it('al terminar el turno ya no se reubica', async () => {
    const terminada = unaReservaDeLaAgenda({
      estado: 'EN_JUEGO',
      inicio: A_LAS('03:00'),
      fin: A_LAS('04:30'),
      cancha: CANCHA_2,
    });
    const enCurso = unaReservaDeLaAgenda({
      estado: 'EN_JUEGO',
      inicio: A_LAS('04:00'),
      fin: A_LAS('05:30'),
    });
    const agenda = crearAgenda([terminada, enCurso]);

    const { turnos } = await agenda.ejecutar({}, true);

    expect(turnos.map(reubica)).toEqual([false, true]);
  });

  it('la agenda de recepción cambia sola cuando el turno termina y deja de ofrecer reubicar', async () => {
    const agenda = crearAgenda([
      unaReservaDeLaAgenda({
        estado: 'EN_JUEGO',
        inicio: A_LAS('04:00'),
        fin: A_LAS('05:30'),
      }),
    ]);

    const { proximoCambio } = await agenda.ejecutar({}, true);

    expect(proximoCambio).toEqual(A_LAS('05:30'));
  });
});
