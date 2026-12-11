import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { PagosDePrueba } from '../../../../test/reservas/dobles/agenda-del-local-de-prueba';
import { ReservasDelTitularDePrueba } from '../../../../test/reservas/dobles/reservas-del-titular-de-prueba';
import {
  enLima,
  JUGADOR,
} from '../../../../test/reservas/fabricas/local-de-reservas';
import type { EstadoDeReserva } from '../dominio/reserva.repository';
import { ListarMisReservasUseCase } from './listar-mis-reservas.use-case';

const AHORA = enLima('2026-11-28', '15:00');
let ultimoId = 0;

function unaReserva(
  fecha: string,
  desde: string,
  estado: EstadoDeReserva = 'CONFIRMADA',
  otros: { titularId?: number; venceEn?: Date | null } = {},
) {
  ultimoId += 1;
  const inicio = enLima(fecha, desde);
  return {
    id: ultimoId,
    titularId: otros.titularId ?? JUGADOR,
    codigo: `RSV${String(ultimoId).padStart(3, '0')}`,
    estado,
    inicio,
    fin: new Date(inicio.getTime() + 60 * 60 * 1000),
    venceEn: otros.venceEn ?? null,
    cancha: {
      nombre: 'Cancha 1',
      tipo: 'FUTBOL_5' as const,
      tieneIluminacion: true,
    },
    precio: Monto.crear('80.00'),
  };
}

function preparar(
  reservas: ReturnType<typeof unaReserva>[],
  pagos = new Map<number, Monto>(),
) {
  return new ListarMisReservasUseCase(
    new ReservasDelTitularDePrueba(reservas),
    new PagosDePrueba(pagos),
    new RelojDePrueba(AHORA),
  );
}

describe('Listar mis reservas', () => {
  it('reparte en Próximas, de la más cercana, y en Historial, de la más reciente', async () => {
    const listar = preparar([
      unaReserva('2026-11-30', '19:00'),
      unaReserva('2026-11-29', '20:00'),
      unaReserva('2026-11-20', '19:00', 'FINALIZADA'),
      unaReserva('2026-11-25', '19:00', 'CANCELADA'),
    ]);

    const { proximas, historial } = await listar.ejecutar(JUGADOR, {});

    expect(proximas.map((r) => r.fecha)).toEqual(['2026-11-29', '2026-11-30']);
    expect(historial.reservas.map((r) => r.fecha)).toEqual([
      '2026-11-25',
      '2026-11-20',
    ]);
    expect(historial).toMatchObject({ total: 2, pagina: 1, porPagina: 10 });
  });

  it('muestra cada reserva con su turno, su precio y su saldo, sin su id', async () => {
    const reserva = unaReserva('2026-11-29', '20:00');
    const listar = preparar(
      [reserva],
      new Map([[reserva.id, Monto.crear('40.00')]]),
    );

    const { proximas } = await listar.ejecutar(JUGADOR, {});

    expect(proximas).toEqual([
      {
        codigo: reserva.codigo,
        estado: 'CONFIRMADA',
        cancha: {
          nombre: 'Cancha 1',
          tipo: 'FUTBOL_5',
          tieneIluminacion: true,
        },
        fecha: '2026-11-29',
        desde: '20:00',
        hasta: '21:00',
        precio: '80.00',
        saldo: '40.00',
      },
    ]);
  });

  it('el Historial va de a 10 y se pide por página', async () => {
    const pasadas = Array.from({ length: 12 }, (_, i) =>
      unaReserva(
        `2026-11-${String(i + 1).padStart(2, '0')}`,
        '19:00',
        'FINALIZADA',
      ),
    );
    const listar = preparar(pasadas);

    const { historial } = await listar.ejecutar(JUGADOR, { pagina: '2' });

    expect(historial).toMatchObject({ total: 12, pagina: 2 });
    expect(historial.reservas.map((r) => r.fecha)).toEqual([
      '2026-11-02',
      '2026-11-01',
    ]);
  });

  it('una pendiente vencida se ve expirada y en el Historial', async () => {
    const listar = preparar([
      unaReserva('2026-11-29', '20:00', 'PENDIENTE_DE_PAGO', {
        venceEn: enLima('2026-11-28', '14:50'),
      }),
    ]);

    const { proximas, historial } = await listar.ejecutar(JUGADOR, {});

    expect(proximas).toEqual([]);
    expect(historial.reservas[0].estado).toBe('EXPIRADA');
    expect(historial.reservas[0].saldo).toBe('0.00');
  });

  it('en el historial, canceladas, vencidas y ausentes no muestran saldo pendiente', async () => {
    const cancelada = unaReserva('2026-11-25', '19:00', 'CANCELADA');
    const ausente = unaReserva('2026-11-24', '19:00', 'AUSENTE');
    const listar = preparar(
      [cancelada, ausente],
      new Map([
        [cancelada.id, Monto.crear('30.00')],
        [ausente.id, Monto.crear('40.00')],
      ]),
    );

    const { historial } = await listar.ejecutar(JUGADOR, {});

    expect(historial.reservas.map((r) => [r.estado, r.saldo])).toEqual([
      ['CANCELADA', '0.00'],
      ['AUSENTE', '0.00'],
    ]);
  });

  it('no muestra las reservas de otra persona', async () => {
    const listar = preparar([
      unaReserva('2026-11-29', '20:00', 'CONFIRMADA', { titularId: 99 }),
    ]);

    const { proximas, historial } = await listar.ejecutar(JUGADOR, {});

    expect(proximas).toEqual([]);
    expect(historial.total).toBe(0);
  });

  it('dice la hora del server y cuándo cambia sola la lista: un vencimiento o el fin de un turno', async () => {
    const vence = enLima('2026-11-28', '15:10');
    const listar = preparar([
      unaReserva('2026-11-28', '20:00', 'PENDIENTE_DE_PAGO', {
        venceEn: vence,
      }),
      unaReserva('2026-11-28', '14:30', 'EN_JUEGO'),
    ]);

    const lista = await listar.ejecutar(JUGADOR, {});

    expect(lista.ahora).toEqual(AHORA);
    expect(lista.proximoCambio).toEqual(vence);
  });

  it('sin próximas no hay cambio que esperar', async () => {
    const lista = await preparar([]).ejecutar(JUGADOR, {});

    expect(lista.proximoCambio).toBeNull();
  });

  it.each(['0', '-1', 'dos', '100001'])(
    'rechaza la página %s con su motivo',
    async (pagina) => {
      await expect(preparar([]).ejecutar(JUGADOR, { pagina })).rejects.toThrow(
        ReglaInvalidaError,
      );
    },
  );
});
