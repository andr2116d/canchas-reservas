import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  AgendaDelLocalDePrueba,
  CANCHA_2,
  PagosDePrueba,
  unaReservaDeLaAgenda,
} from '../../../../test/reservas/dobles/agenda-del-local-de-prueba';
import { ConsultarAgendaUseCase } from './consultar-agenda.use-case';

const A_LAS = (hora: string) => new Date(`2026-11-22T${hora}:00.000-05:00`);

describe('Saldo en la agenda según el estado', () => {
  it('cancelada, vencida y ausente devuelven saldo 0.00 y no se marcan como pagadas', async () => {
    const cancelada = unaReservaDeLaAgenda({ estado: 'CANCELADA' });
    const vencida = unaReservaDeLaAgenda({
      cancha: CANCHA_2,
      estado: 'PENDIENTE_DE_PAGO',
      venceEn: A_LAS('04:50'),
    });
    const ausente = unaReservaDeLaAgenda({
      inicio: A_LAS('20:00'),
      fin: A_LAS('21:00'),
      estado: 'AUSENTE',
    });
    const pagos = new Map([
      [cancelada.id, Monto.crear('30')],
      [ausente.id, Monto.crear('40')],
    ]);
    const agenda = new ConsultarAgendaUseCase(
      new AgendaDelLocalDePrueba([cancelada, vencida, ausente]),
      new PagosDePrueba(pagos),
      new RelojDePrueba(),
    );

    const { turnos } = await agenda.ejecutar({});

    expect(
      turnos.map((t) => [t.estado, t.pagado, t.saldo, t.pagada]),
    ).toEqual([
      ['CANCELADA', '30.00', '0.00', false],
      ['EXPIRADA', '0.00', '0.00', false],
      ['AUSENTE', '40.00', '0.00', false],
    ]);
  });

  it('confirmada y pendiente vigente conservan su saldo pendiente', async () => {
    const confirmada = unaReservaDeLaAgenda({ estado: 'CONFIRMADA' });
    const pendiente = unaReservaDeLaAgenda({
      cancha: CANCHA_2,
      estado: 'PENDIENTE_DE_PAGO',
      venceEn: A_LAS('05:15'),
    });
    const agenda = new ConsultarAgendaUseCase(
      new AgendaDelLocalDePrueba([confirmada, pendiente]),
      new PagosDePrueba(new Map([[confirmada.id, Monto.crear('30')]])),
      new RelojDePrueba(),
    );

    const { turnos } = await agenda.ejecutar({});

    expect(turnos.map((t) => [t.estado, t.saldo, t.pagada])).toEqual([
      ['CONFIRMADA', '50.00', false],
      ['PENDIENTE_DE_PAGO', '80.00', false],
    ]);
  });
});
