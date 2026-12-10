import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  CancelacionCambioError,
  decidirCancelacion,
  preverCancelacion,
  type ReservaParaCancelar,
} from './cancelacion-del-jugador';

const INICIO = new Date('2026-12-05T00:00:00Z');
const horasAntes = (horas: number) =>
  new Date(INICIO.getTime() - horas * 3_600_000);

function unaReserva(
  cambios: Partial<ReservaParaCancelar> = {},
): ReservaParaCancelar {
  const base = {
    estado: 'CONFIRMADA' as const,
    inicio: INICIO,
    venceEn: null,
    adelanto: Monto.crear('40.00'),
    pagado: Monto.crear('40.00'),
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

describe('Cancelación del jugador', () => {
  it('con tiempo devuelve todo el adelanto, en dinero o en crédito, según la regla de la reserva', () => {
    expect(preverCancelacion(unaReserva(), horasAntes(30))).toMatchObject({
      desdeHoras: 24,
      porcentaje: 100,
      formas: ['DINERO', 'CREDITO'],
      pagado: '40.00',
      totalADevolver: '40.00',
      retenido: '0.00',
    });
  });

  it('el límite exacto cuenta para el rango mayor', () => {
    expect(preverCancelacion(unaReserva(), horasAntes(24)).porcentaje).toBe(
      100,
    );
    expect(
      preverCancelacion(unaReserva(), new Date(horasAntes(24).getTime() + 1000))
        .porcentaje,
    ).toBe(0);
  });

  it('tarde retiene el adelanto y devuelve en dinero lo pagado por encima', () => {
    const prevision = preverCancelacion(
      unaReserva({ pagado: Monto.crear('80.00') }),
      horasAntes(2),
    );

    expect(prevision).toMatchObject({
      retenido: '40.00',
      excedente: '40.00',
      totalADevolver: '40.00',
      formas: ['DINERO'],
    });
  });

  it('sin nada pagado se cancela sin devoluciones, créditos ni retenciones', () => {
    const prevision = preverCancelacion(
      unaReserva({
        estado: 'PENDIENTE_DE_PAGO',
        venceEn: horasAntes(20),
        pagado: Monto.desdeCentimos(0),
      }),
      horasAntes(30),
    );

    expect(prevision).toMatchObject({
      pagado: '0.00',
      formas: [],
      totalADevolver: '0.00',
      retenido: '0.00',
    });
  });

  it('con un pago por validar pide esperar su resultado', () => {
    expect(() =>
      preverCancelacion(
        unaReserva({ estado: 'PENDIENTE_DE_VALIDACION' }),
        horasAntes(30),
      ),
    ).toThrow(
      new ConflictoError(
        'Hay un pago por validar: espera su resultado antes de cancelar.',
        {},
      ),
    );
  });

  it.each([
    'EN_JUEGO',
    'CANCELADA',
    'FINALIZADA',
    'AUSENTE',
    'EXPIRADA',
  ] as const)('una reserva %s no se cancela', (estado) => {
    expect(() =>
      preverCancelacion(unaReserva({ estado }), horasAntes(30)),
    ).toThrow(/ya no se puede cancelar/);
  });

  it('una pendiente vencida ya no se cancela', () => {
    expect(() =>
      preverCancelacion(
        unaReserva({
          estado: 'PENDIENTE_DE_PAGO',
          venceEn: horasAntes(31),
          pagado: Monto.desdeCentimos(0),
        }),
        horasAntes(30),
      ),
    ).toThrow('La reserva está expirada: ya no se puede cancelar.');
  });

  it('una reserva que ya empezó no se cancela', () => {
    expect(() => preverCancelacion(unaReserva(), INICIO)).toThrow(
      'La reserva ya empezó: ya no se puede cancelar.',
    );
  });

  describe('al confirmar', () => {
    it('reparte lo pagado según la forma elegida', () => {
      expect(
        decidirCancelacion(unaReserva(), horasAntes(30), {
          forma: 'CREDITO',
          totalADevolver: '40.00',
        }),
      ).toMatchObject({
        devolucionEnDinero: Monto.desdeCentimos(0),
        devolucionEnCredito: Monto.crear('40.00'),
        retenido: Monto.desdeCentimos(0),
        minutosDeAnticipacion: 30 * 60,
      });
    });

    it('si el resultado no es el que se mostró, no cancela y da el nuevo', () => {
      const confirmar = () =>
        decidirCancelacion(unaReserva(), horasAntes(2), {
          forma: 'DINERO',
          totalADevolver: '40.00',
        });

      expect(confirmar).toThrow(CancelacionCambioError);
      expect(confirmar).toThrow(
        'Lo que se devuelve cambió. Revisa los montos nuevos y confirma otra vez.',
      );
    });

    it('pide elegir cómo recibir la devolución si hay más de una forma', () => {
      expect(() =>
        decidirCancelacion(unaReserva(), horasAntes(30), {
          totalADevolver: '40.00',
        }),
      ).toThrow(ReglaInvalidaError);
    });

    it('no acepta crédito si la regla no lo ofrece', () => {
      const tarde = unaReserva({ pagado: Monto.crear('80.00') });

      expect(() =>
        decidirCancelacion(tarde, horasAntes(2), {
          forma: 'CREDITO',
          totalADevolver: '40.00',
        }),
      ).toThrow(ReglaInvalidaError);
    });

    it('con una sola forma la usa aunque no se elija, y sin nada que devolver no guarda forma', () => {
      const tarde = decidirCancelacion(
        unaReserva({ pagado: Monto.crear('80.00') }),
        horasAntes(2),
        { totalADevolver: '40.00' },
      );
      const sinPago = decidirCancelacion(
        unaReserva({
          estado: 'PENDIENTE_DE_PAGO',
          venceEn: horasAntes(20),
          pagado: Monto.desdeCentimos(0),
        }),
        horasAntes(30),
        { totalADevolver: '0.00' },
      );

      expect(tarde.devolucionEnDinero.enSoles()).toBe('40.00');
      expect(sinPago).toMatchObject({
        devolucionEnDinero: Monto.desdeCentimos(0),
        devolucionEnCredito: Monto.desdeCentimos(0),
      });
    });
  });

  describe('con varios turnos', () => {
    const HORA = 3_600_000;
    const deDosHoras = () =>
      unaReserva({
        turnos: [
          { inicio: INICIO, adelanto: Monto.crear('20.00') },
          {
            inicio: new Date(INICIO.getTime() + HORA),
            adelanto: Monto.crear('20.00'),
          },
        ],
      });

    it('cada hora sigue la regla según cuánto falta para su inicio', () => {
      // A la primera le faltan 23 h 30 (0 %) y a la segunda, 24 h 30 (100 %).
      const prevision = preverCancelacion(deDosHoras(), horasAntes(23.5));

      expect(prevision).toMatchObject({
        pagado: '40.00',
        totalADevolver: '20.00',
        retenido: '20.00',
        minutosDeAnticipacion: 1410,
        formas: ['DINERO', 'CREDITO'],
      });
      expect(prevision.turnos).toEqual([
        expect.objectContaining({
          minutosDeAnticipacion: 1410,
          porcentaje: 0,
          devolucion: '0.00',
          retenido: '20.00',
        }),
        expect.objectContaining({
          minutosDeAnticipacion: 1470,
          porcentaje: 100,
          devolucion: '20.00',
          retenido: '0.00',
        }),
      ]);
    });

    it('la decisión guarda lo que devolvió y retuvo cada turno', () => {
      const decision = decidirCancelacion(deDosHoras(), horasAntes(23.5), {
        forma: 'DINERO',
        totalADevolver: '20.00',
      });

      expect(
        decision.turnos.map(
          ({ inicio, desdeHoras, anticipo, devuelto, retenido }) => ({
            inicio,
            desdeHoras,
            anticipo: anticipo.enSoles(),
            devuelto: devuelto.enSoles(),
            retenido: retenido.enSoles(),
          }),
        ),
      ).toEqual([
        {
          inicio: INICIO,
          desdeHoras: 0,
          anticipo: '20.00',
          devuelto: '0.00',
          retenido: '20.00',
        },
        {
          inicio: new Date(INICIO.getTime() + HORA),
          desdeHoras: 24,
          anticipo: '20.00',
          devuelto: '20.00',
          retenido: '0.00',
        },
      ]);
      expect(decision.retenido.enSoles()).toBe('20.00');
    });
  });
});
