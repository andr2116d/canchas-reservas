import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import type { ReservaParaCancelar } from './cancelacion-del-jugador';
import {
  decidirCancelacionEnRecepcion,
  preverCancelacionEnRecepcion,
} from './cancelacion-en-recepcion';

const INICIO = new Date('2026-12-05T00:00:00Z');
const horasAntes = (horas: number) =>
  new Date(INICIO.getTime() - horas * 3_600_000);
const FALLA = 'Se cortó la luz en toda la cuadra.';

function unaReserva(
  cambios: Partial<ReservaParaCancelar> = {},
): ReservaParaCancelar {
  const base = {
    estado: 'CONFIRMADA' as const,
    inicio: INICIO,
    venceEn: null,
    adelanto: Monto.crear('40.00'),
    pagado: Monto.crear('80.00'),
    pagos: [],
    rangos: [
      { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
      { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
    ],
    ...cambios,
  };
  return {
    ...base,
    turnos: cambios.turnos ?? [
      { inicio: base.inicio, adelanto: base.adelanto },
    ],
  };
}

describe('Cancelación desde recepción', () => {
  it('a pedido del cliente aplica la regla de la reserva, como el jugador', () => {
    expect(
      preverCancelacionEnRecepcion(
        unaReserva(),
        horasAntes(2),
        'A_PEDIDO_DEL_CLIENTE',
      ),
    ).toMatchObject({
      porcentaje: 0,
      retenido: '40.00',
      totalADevolver: '40.00',
      formas: ['DINERO'],
    });
  });

  it('por una falla del local devuelve el 100 % de lo pagado, en dinero o en crédito, sin importar la anticipación', () => {
    expect(
      preverCancelacionEnRecepcion(
        unaReserva(),
        horasAntes(2),
        'FALLA_DEL_LOCAL',
      ),
    ).toMatchObject({
      porcentaje: 100,
      retenido: '0.00',
      totalADevolver: '80.00',
      formas: ['DINERO', 'CREDITO'],
    });
  });

  it('por una falla del local se cancela aunque el turno ya haya empezado; a pedido del cliente, no', () => {
    const empezado = new Date(INICIO.getTime() + 10 * 60_000);

    expect(
      preverCancelacionEnRecepcion(unaReserva(), empezado, 'FALLA_DEL_LOCAL')
        .totalADevolver,
    ).toBe('80.00');
    expect(() =>
      preverCancelacionEnRecepcion(
        unaReserva(),
        empezado,
        'A_PEDIDO_DEL_CLIENTE',
      ),
    ).toThrow('La reserva ya empezó: ya no se puede cancelar.');
  });

  it('por una falla del local sin nada pagado el importe es S/ 0.00', () => {
    const sinPago = unaReserva({
      estado: 'PENDIENTE_DE_PAGO',
      venceEn: horasAntes(1),
      pagado: Monto.desdeCentimos(0),
    });

    expect(
      preverCancelacionEnRecepcion(sinPago, horasAntes(2), 'FALLA_DEL_LOCAL'),
    ).toMatchObject({ totalADevolver: '0.00', formas: [] });
  });

  it('una reserva que ya no espera su turno no se cancela por ningún motivo', () => {
    expect(() =>
      preverCancelacionEnRecepcion(
        unaReserva({ estado: 'FINALIZADA' }),
        horasAntes(2),
        'FALLA_DEL_LOCAL',
      ),
    ).toThrow('La reserva está finalizada: ya no se puede cancelar.');
  });

  describe('al confirmar', () => {
    it('una falla del local exige su descripción de 10 a 300 caracteres', () => {
      const confirmar = (descripcion?: string) =>
        decidirCancelacionEnRecepcion(unaReserva(), horasAntes(2), {
          motivo: 'FALLA_DEL_LOCAL',
          descripcion,
          forma: 'DINERO',
          totalADevolver: '80.00',
        });

      expect(() => confirmar()).toThrow(ReglaInvalidaError);
      expect(() => confirmar('   corto   ')).toThrow(ReglaInvalidaError);
      expect(() => confirmar('x'.repeat(301))).toThrow(ReglaInvalidaError);
      expect(confirmar(`  ${FALLA}  `)).toMatchObject({
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: FALLA,
        devolucionEnDinero: Monto.crear('80.00'),
        retenido: Monto.desdeCentimos(0),
      });
    });

    it('a pedido del cliente no guarda descripción y reparte como el jugador', () => {
      const decision = decidirCancelacionEnRecepcion(
        unaReserva(),
        horasAntes(30),
        {
          motivo: 'A_PEDIDO_DEL_CLIENTE',
          descripcion: 'No se usa en este motivo.',
          forma: 'CREDITO',
          totalADevolver: '80.00',
        },
      );

      expect(decision).toMatchObject({
        motivo: 'A_PEDIDO_DEL_CLIENTE',
        descripcion: null,
        devolucionEnCredito: Monto.crear('80.00'),
      });
    });
  });

  it('por una falla del local cada turno devuelve el 100 % de lo pagado de su parte, aunque ya haya empezado', () => {
    const segunda = new Date(INICIO.getTime() + 3_600_000);
    const reserva = unaReserva({
      pagado: Monto.crear('30.00'),
      turnos: [
        { inicio: INICIO, adelanto: Monto.crear('20.00') },
        { inicio: segunda, adelanto: Monto.crear('20.00') },
      ],
    });

    const decision = decidirCancelacionEnRecepcion(
      reserva,
      new Date(INICIO.getTime() + 30 * 60_000),
      {
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: FALLA,
        forma: 'DINERO',
        totalADevolver: '30.00',
      },
    );

    expect(
      decision.turnos.map(
        ({
          minutosDeAnticipacion,
          porcentaje,
          anticipo,
          devuelto,
          retenido,
        }) => [
          minutosDeAnticipacion,
          porcentaje,
          anticipo.enSoles(),
          devuelto.enSoles(),
          retenido.enSoles(),
        ],
      ),
    ).toEqual([
      [0, 100, '15.00', '15.00', '0.00'],
      [30, 100, '15.00', '15.00', '0.00'],
    ]);
  });
});
