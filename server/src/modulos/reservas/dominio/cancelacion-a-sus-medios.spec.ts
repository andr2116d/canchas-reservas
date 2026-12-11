import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  decidirCancelacion,
  preverCancelacion,
  type ReservaParaCancelar,
} from './cancelacion-del-jugador';
import type { PagoDelTurno } from './devolucion-a-sus-medios';

const INICIO = new Date('2026-12-05T00:00:00Z');
const CON_TIEMPO = new Date(INICIO.getTime() - 30 * 3_600_000);
const TARDE = new Date(INICIO.getTime() - 2 * 3_600_000);

const pago = (
  medio: PagoDelTurno['medio'],
  soles: string,
  intentoId: number | null = null,
): PagoDelTurno => ({ medio, monto: Monto.crear(soles), intentoId });

function pagadaCon(
  pagos: PagoDelTurno[],
  ofreceCredito = true,
): ReservaParaCancelar {
  const centimos = pagos.reduce((suma, { monto }) => suma + monto.centimos, 0);
  return {
    estado: 'CONFIRMADA',
    inicio: INICIO,
    venceEn: null,
    adelanto: Monto.crear('20.00'),
    turnos: [{ inicio: INICIO, adelanto: Monto.crear('20.00') }],
    pagado: Monto.desdeCentimos(centimos),
    pagos,
    rangos: [
      { desdeHoras: 24, porcentaje: 100, ofreceCredito },
      { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
    ],
  };
}

const CON_TARJETA_YAPE_Y_QR = pagadaCon([
  pago('TARJETA', '10.00', 1),
  pago('YAPE', '10.00', 2),
  pago('BILLETERA', '10.00', 3),
]);

describe('Cancelación con devolución a los medios con que se pagó', () => {
  it('ofrece devolver a cada medio o todo como crédito, y marca lo pagado con QR', () => {
    const prevision = preverCancelacion(CON_TARJETA_YAPE_Y_QR, CON_TIEMPO);

    expect(prevision.formas).toEqual(['A_SUS_MEDIOS', 'CREDITO']);
    expect(prevision.aSusMedios).toEqual([
      { medio: 'YAPE', monto: '10.00', vuelveSolo: true },
      { medio: 'TARJETA', monto: '10.00', vuelveSolo: true },
      { medio: 'BILLETERA', monto: '10.00', vuelveSolo: false },
    ]);
  });

  it('sin un pago con tarjeta o Yape en línea no ofrece devolver a los medios', () => {
    const prevision = preverCancelacion(
      pagadaCon([pago('BILLETERA', '10.00', 1), pago('EFECTIVO', '20.00')]),
      CON_TIEMPO,
    );

    expect(prevision.formas).toEqual(['DINERO', 'CREDITO']);
    expect(prevision.aSusMedios).toBeNull();
  });

  it('a los medios: la tarjeta y el Yape vuelven por la pasarela y lo del QR va como se elija', () => {
    const decision = decidirCancelacion(CON_TARJETA_YAPE_Y_QR, CON_TIEMPO, {
      forma: 'A_SUS_MEDIOS',
      restoEn: 'CREDITO',
      totalADevolver: '30.00',
    });

    expect(decision).toMatchObject({
      devolucionPorLaPasarela: Monto.crear('20.00'),
      devolucionEnCredito: Monto.crear('10.00'),
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionesPorLaPasarela: [
        { intentoId: 2, medio: 'YAPE', monto: Monto.crear('10.00') },
        { intentoId: 1, medio: 'TARJETA', monto: Monto.crear('10.00') },
      ],
    });
  });

  it('pide elegir cómo recibir lo pagado con QR cuando hay crédito y recepción', () => {
    expect(() =>
      decidirCancelacion(CON_TARJETA_YAPE_Y_QR, CON_TIEMPO, {
        forma: 'A_SUS_MEDIOS',
        totalADevolver: '30.00',
      }),
    ).toThrow(
      new ReglaInvalidaError({
        restoEn:
          'Elige si lo que no vuelve a su medio va como crédito o en recepción.',
      }),
    );
  });

  it('si la regla no ofrece crédito, lo pagado con QR va a recepción sin preguntar', () => {
    const decision = decidirCancelacion(
      pagadaCon(
        [pago('TARJETA', '10.00', 1), pago('BILLETERA', '10.00', 2)],
        false,
      ),
      CON_TIEMPO,
      { forma: 'A_SUS_MEDIOS', totalADevolver: '20.00' },
    );

    expect(decision.devolucionEnDinero).toEqual(Monto.crear('10.00'));
    expect(decision.devolucionPorLaPasarela).toEqual(Monto.crear('10.00'));
  });

  it('no acepta llevar a crédito lo del QR si la regla no lo ofrece', () => {
    expect(() =>
      decidirCancelacion(
        pagadaCon(
          [pago('TARJETA', '10.00', 1), pago('BILLETERA', '10.00', 2)],
          false,
        ),
        CON_TIEMPO,
        { forma: 'A_SUS_MEDIOS', restoEn: 'CREDITO', totalADevolver: '20.00' },
      ),
    ).toThrow(ReglaInvalidaError);
  });

  it('lo que vuelve a una tarjeta no se entrega en recepción: solo vuelve a ella o va como crédito', () => {
    expect(() =>
      decidirCancelacion(CON_TARJETA_YAPE_Y_QR, CON_TIEMPO, {
        forma: 'DINERO',
        totalADevolver: '30.00',
      }),
    ).toThrow(ReglaInvalidaError);
  });

  it('sin tarjeta en lo que se devuelve, todo en recepción sigue disponible y no pide nada a la pasarela', () => {
    const reserva = pagadaCon([
      pago('YAPE', '10.00', 1),
      pago('BILLETERA', '10.00', 2),
    ]);

    const prevision = preverCancelacion(reserva, CON_TIEMPO);
    const decision = decidirCancelacion(reserva, CON_TIEMPO, {
      forma: 'DINERO',
      totalADevolver: '20.00',
    });

    expect(prevision.formas).toEqual(['A_SUS_MEDIOS', 'DINERO', 'CREDITO']);
    expect(decision.devolucionEnDinero).toEqual(Monto.crear('20.00'));
    expect(decision.devolucionesPorLaPasarela).toEqual([]);
  });

  it('si la tarjeta queda en lo retenido, todo en recepción sigue disponible', () => {
    const reserva = pagadaCon([
      pago('TARJETA', '20.00', 1),
      pago('EFECTIVO', '10.00'),
    ]);

    expect(preverCancelacion(reserva, TARDE).formas).toEqual(['DINERO']);
  });

  it('con parte retenida, lo devuelto sale de los últimos pagos', () => {
    const reserva = pagadaCon([
      pago('TARJETA', '20.00', 1),
      pago('YAPE', '10.00', 2),
    ]);

    const decision = decidirCancelacion(reserva, TARDE, {
      forma: 'A_SUS_MEDIOS',
      totalADevolver: '10.00',
    });

    expect(decision.devolucionesPorLaPasarela).toEqual([
      { intentoId: 2, medio: 'YAPE', monto: Monto.crear('10.00') },
    ]);
    expect(decision.retenido).toEqual(Monto.crear('20.00'));
  });

  it('lo pagado con crédito vuelve solo al crédito: no se ofrece todo en recepción', () => {
    const reserva = pagadaCon([pago('CREDITO', '10.00'), pago('EFECTIVO', '10.00')]);

    const prevision = preverCancelacion(reserva, CON_TIEMPO);
    const decision = decidirCancelacion(reserva, CON_TIEMPO, {
      forma: 'A_SUS_MEDIOS',
      restoEn: 'DINERO',
      totalADevolver: '20.00',
    });

    expect(prevision.formas).toEqual(['A_SUS_MEDIOS', 'CREDITO']);
    expect(decision).toMatchObject({
      devolucionAlCredito: Monto.crear('10.00'),
      devolucionEnDinero: Monto.crear('10.00'),
      devolucionEnCredito: Monto.desdeCentimos(0),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
    });
  });

  it('todo como crédito lleva también lo pagado con crédito, sin devolverlo aparte', () => {
    const reserva = pagadaCon([pago('CREDITO', '10.00'), pago('EFECTIVO', '10.00')]);

    const decision = decidirCancelacion(reserva, CON_TIEMPO, {
      forma: 'CREDITO',
      totalADevolver: '20.00',
    });

    expect(decision).toMatchObject({
      devolucionEnCredito: Monto.crear('20.00'),
      devolucionAlCredito: Monto.desdeCentimos(0),
    });
  });

  it('no acepta devolver a los medios si no se ofreció', () => {
    expect(() =>
      decidirCancelacion(pagadaCon([pago('EFECTIVO', '20.00')]), CON_TIEMPO, {
        forma: 'A_SUS_MEDIOS',
        totalADevolver: '20.00',
      }),
    ).toThrow(ReglaInvalidaError);
  });

  describe('cuando la reserva se hizo sin cuenta', () => {
    it('con tarjeta o Yape ofrece solo devolución al medio con que se pagó, sin crédito ni todo en recepción', () => {
      const reserva = {
        ...pagadaCon([pago('TARJETA', '20.00', 1), pago('YAPE', '10.00', 2)]),
        invitada: true,
      };

      const prevision = preverCancelacion(reserva, CON_TIEMPO);
      const decision = decidirCancelacion(reserva, CON_TIEMPO, {
        totalADevolver: '30.00',
      });

      expect(prevision.formas).toEqual(['A_SUS_MEDIOS']);
      expect(decision).toMatchObject({
        devolucionPorLaPasarela: Monto.crear('30.00'),
        devolucionEnDinero: Monto.desdeCentimos(0),
        devolucionEnCredito: Monto.desdeCentimos(0),
      });
      expect(() =>
        decidirCancelacion(reserva, CON_TIEMPO, {
          forma: 'DINERO',
          totalADevolver: '30.00',
        }),
      ).toThrow(ReglaInvalidaError);
      expect(() =>
        decidirCancelacion(reserva, CON_TIEMPO, {
          forma: 'CREDITO',
          totalADevolver: '30.00',
        }),
      ).toThrow(ReglaInvalidaError);
    });

    it('con tarjeta y QR devuelve la tarjeta por la pasarela y el resto en dinero, nunca en crédito', () => {
      const reserva = {
        ...pagadaCon([
          pago('TARJETA', '10.00', 1),
          pago('BILLETERA', '10.00', 2),
        ]),
        invitada: true,
      };

      const prevision = preverCancelacion(reserva, CON_TIEMPO);
      const decision = decidirCancelacion(reserva, CON_TIEMPO, {
        forma: 'A_SUS_MEDIOS',
        totalADevolver: '20.00',
      });

      expect(prevision.formas).toEqual(['A_SUS_MEDIOS']);
      expect(decision.devolucionPorLaPasarela).toEqual(Monto.crear('10.00'));
      expect(decision.devolucionEnDinero).toEqual(Monto.crear('10.00'));
      expect(decision.devolucionEnCredito).toEqual(Monto.desdeCentimos(0));
      expect(() =>
        decidirCancelacion(reserva, CON_TIEMPO, {
          forma: 'A_SUS_MEDIOS',
          restoEn: 'CREDITO',
          totalADevolver: '20.00',
        }),
      ).toThrow(ReglaInvalidaError);
    });

    it('pagada solo con QR no ofrece crédito y devuelve en dinero', () => {
      const reserva = {
        ...pagadaCon([pago('BILLETERA', '20.00', 1)]),
        invitada: true,
      };

      const prevision = preverCancelacion(reserva, CON_TIEMPO);

      expect(prevision.formas).toEqual(['DINERO']);
      expect(() =>
        decidirCancelacion(reserva, CON_TIEMPO, {
          forma: 'CREDITO',
          totalADevolver: '20.00',
        }),
      ).toThrow(ReglaInvalidaError);
    });
  });
});
