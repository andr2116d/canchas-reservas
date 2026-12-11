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

describe('ConsultarAgendaUseCase: llegada y ausencia', () => {
  it('avisa a recepción al llegar el fin y vuelve a consultar al minuto siguiente', async () => {
    const agenda = crearAgenda([
      unaReservaDeLaAgenda({
        estado: 'EN_JUEGO',
        inicio: A_LAS('04:00'),
        fin: A_LAS('05:00'),
      }),
    ]);

    const recepcion = await agenda.ejecutar({}, true);
    const administracion = await agenda.ejecutar({}, false, true);

    expect(recepcion.turnos[0]).toMatchObject({
      minutosPendienteDeCierre: 0,
      acciones: expect.arrayContaining(['FINALIZAR']),
    });
    expect(recepcion.proximoCambio).toEqual(A_LAS('05:01'));
    expect(administracion.turnos[0].minutosPendienteDeCierre).toBeNull();
    expect(administracion.turnos[0].acciones).not.toContain('FINALIZAR');
  });

  it('con el check-in hecho antes de su hora, dice cuándo llegó y pasa a en juego al empezar', async () => {
    const agenda = crearAgenda([
      unaReservaDeLaAgenda({
        estado: 'EN_JUEGO',
        inicio: A_LAS('05:30'),
        fin: A_LAS('06:30'),
        checkInEn: A_LAS('04:40'),
      }),
    ]);

    const { turnos, proximoCambio } = await agenda.ejecutar({}, true);

    expect(turnos[0]).toMatchObject({
      estado: 'EN_JUEGO',
      llegoEn: A_LAS('04:40'),
    });
    expect(turnos[0].acciones).not.toContain('FINALIZAR');
    expect(proximoCambio).toEqual(A_LAS('05:30'));
  });

  // A las 05:00 un turno de 04:30 ya pasó su tolerancia de 15 minutos (04:45).
  const yaEmpezado = (cambios: Partial<ReservaDeLaAgenda> = {}) =>
    unaReservaDeLaAgenda({
      inicio: A_LAS('04:30'),
      fin: A_LAS('05:30'),
      ...cambios,
    });

  it('pasada la tolerancia queda sin llegar y ofrece marcarla ausente a recepción y a administración', async () => {
    const agenda = crearAgenda([yaEmpezado()]);

    // Solo recepción reubica.
    for (const [rol, acciones] of [
      [
        [true, false],
        ['MARCAR_AUSENTE', 'CANCELAR', 'REUBICAR'],
      ],
      [
        [false, true],
        ['MARCAR_AUSENTE', 'CANCELAR'],
      ],
    ] as const) {
      const { turnos } = await agenda.ejecutar({}, ...rol);
      expect(turnos[0]).toMatchObject({ sinLlegar: true, acciones });
    }
  });

  it('dentro de la tolerancia no ofrece marcarla y la agenda cambia sola cuando termina', async () => {
    const agenda = crearAgenda([
      unaReservaDeLaAgenda({ inicio: A_LAS('04:50'), fin: A_LAS('05:50') }),
    ]);

    const { turnos, proximoCambio } = await agenda.ejecutar({}, true);

    expect(turnos[0]).toMatchObject({
      sinLlegar: false,
      acciones: ['CHECK_IN', 'CANCELAR', 'REUBICAR'],
    });
    expect(proximoCambio).toEqual(new Date(A_LAS('05:05').getTime() + 1));
  });

  it('una ausente solo ofrece corregirla a administración', async () => {
    const agenda = crearAgenda([yaEmpezado({ estado: 'AUSENTE' })]);

    const deRecepcion = await agenda.ejecutar({}, true, false);
    const deAdministracion = await agenda.ejecutar({}, false, true);

    expect(deRecepcion.turnos[0]).toMatchObject({
      sinLlegar: false,
      acciones: [],
    });
    expect(deAdministracion.turnos[0].acciones).toEqual(['CORREGIR_AUSENCIA']);
  });

  it('con una ausencia corregida, recepción puede hacer el check-in hasta que termine el turno', async () => {
    const agenda = crearAgenda([
      yaEmpezado({ ausenciaCorregida: true }),
      yaEmpezado({ cancha: CANCHA_2 }),
    ]);

    const { turnos, proximoCambio } = await agenda.ejecutar({}, true);

    expect(turnos[0].acciones).toContain('CHECK_IN');
    expect(turnos[1].acciones).not.toContain('CHECK_IN');
    expect(proximoCambio).toEqual(A_LAS('05:30'));
  });

  it('con varios turnos permite el check-in hasta la tolerancia del último y recién después marca sin llegar', async () => {
    // Reloj en 05:00; reserva de 04:00 a 06:00 (último turno inicia 05:00, tolerancia hasta 05:15).
    const agenda = crearAgenda([
      unaReservaDeLaAgenda({
        inicio: A_LAS('04:00'),
        fin: A_LAS('06:00'),
        inicioDelUltimoTurno: A_LAS('05:00'),
      }),
    ]);

    const { turnos, proximoCambio } = await agenda.ejecutar({}, true);

    expect(turnos[0]).toMatchObject({
      sinLlegar: false,
      acciones: ['CHECK_IN', 'CANCELAR', 'REUBICAR'],
    });
    expect(proximoCambio).toEqual(new Date(A_LAS('05:15').getTime() + 1));
  });
});
