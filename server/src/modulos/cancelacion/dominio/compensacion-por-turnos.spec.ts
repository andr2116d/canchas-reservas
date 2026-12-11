import { randomInt } from 'node:crypto';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { calcularCompensacion } from './compensacion';
import { calcularCompensacionPorTurnos } from './compensacion-por-turnos';
import { ReglaDeCancelacion } from './regla-de-cancelacion';

/** La regla de producción: 100 % desde 24 h y 50 % desde 6 h, con crédito; 0 % antes. */
const PRODUCCION = ReglaDeCancelacion.crear([
  { desdeHoras: '24', porcentaje: '100', ofreceCredito: true },
  { desdeHoras: '6', porcentaje: '50', ofreceCredito: true },
  { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
]);
const HORA = 3_600_000;
const soles = (texto: string) => Monto.crear(texto);
/** Las 18:00 de un día cualquiera, en Lima. */
const SEIS_DE_LA_TARDE = new Date('2026-12-12T18:00:00-05:00');
const aLas = (horas: number) =>
  new Date(SEIS_DE_LA_TARDE.getTime() + (horas - 18) * HORA);
const turno = (desde: number, adelanto: string) => ({
  inicio: aLas(desde),
  adelanto: soles(adelanto),
});

describe('calcularCompensacionPorTurnos', () => {
  it('cada hora sigue la regla según cuánto falta para su inicio', () => {
    // A las 12:30: a las 18:00 le faltan 5 h 30 (0 %) y a las 19:00, 6 h 30 (50 %).
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [turno(18, '40'), turno(19, '50')],
      pagado: soles('90'),
      ahora: aLas(12.5),
    });

    expect(resultado.turnos).toEqual([
      expect.objectContaining({
        inicio: aLas(18),
        minutosDeAnticipacion: 330,
        desdeHoras: 0,
        porcentaje: 0,
        anticipo: '40.00',
        devolucion: '0.00',
        retenido: '40.00',
      }),
      expect.objectContaining({
        inicio: aLas(19),
        minutosDeAnticipacion: 390,
        desdeHoras: 6,
        porcentaje: 50,
        anticipo: '50.00',
        devolucion: '25.00',
        retenido: '25.00',
      }),
    ]);
    expect(resultado).toMatchObject({
      devolucionDelAnticipo: '25.00',
      retenido: '65.00',
      excedente: '0.00',
      totalADevolver: '25.00',
      minutosDeAnticipacion: 330,
      desdeHoras: 0,
      porcentaje: 0,
    });
  });

  it('las horas que empiezan más tarde devuelven más que la primera', () => {
    // De 8:00 a 12:00 con S/ 40 de adelanto por hora; se cancela a las 3:00: a la de 8:00 le
    // faltan 5 h (0 %) y a las demás, 6 h o más (50 %).
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [
        turno(8, '40'),
        turno(9, '40'),
        turno(10, '40'),
        turno(11, '40'),
      ],
      pagado: soles('160'),
      ahora: aLas(3),
    });

    expect(resultado.turnos.map(({ porcentaje }) => porcentaje)).toEqual([
      0, 50, 50, 50,
    ]);
    expect(resultado).toMatchObject({
      devolucionDelAnticipo: '60.00',
      retenido: '100.00',
    });
  });

  it('lo pagado que no cubre el adelanto se reparte entre las horas en proporción a su parte', () => {
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [turno(18, '40'), turno(19, '50')],
      pagado: soles('45'),
      ahora: aLas(12.5),
    });

    expect(resultado.turnos.map(({ anticipo }) => anticipo)).toEqual([
      '20.00',
      '25.00',
    ]);
    expect(resultado).toMatchObject({
      devolucionDelAnticipo: '12.50',
      retenido: '32.50',
      totalADevolver: '12.50',
    });
  });

  it('el reparto de lo pagado cuadra al céntimo: lo que sobra va a la última hora', () => {
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [turno(18, '30'), turno(19, '30'), turno(20, '30')],
      pagado: soles('10.01'),
      ahora: aLas(-30),
    });

    expect(resultado.turnos.map(({ anticipo }) => anticipo)).toEqual([
      '3.33',
      '3.33',
      '3.35',
    ]);
    expect(resultado.devolucionDelAnticipo).toBe('10.01');
  });

  it('cada hora devuelve a 10 céntimos hacia arriba, sin pasar de lo que se pagó de ella', () => {
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [turno(18, '20.85'), turno(19, '20.85')],
      pagado: soles('41.70'),
      ahora: aLas(11),
    });

    expect(resultado.turnos.map(({ devolucion }) => devolucion)).toEqual([
      '10.50',
      '10.50',
    ]);
    expect(resultado).toMatchObject({
      devolucionDelAnticipo: '21.00',
      retenido: '20.70',
    });
  });

  it('lo pagado por encima del adelanto se devuelve siempre', () => {
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [turno(18, '40'), turno(19, '50')],
      pagado: soles('180'),
      ahora: aLas(17),
    });

    expect(resultado).toMatchObject({
      devolucionDelAnticipo: '0.00',
      retenido: '90.00',
      excedente: '90.00',
      totalADevolver: '90.00',
      formas: ['DINERO'],
    });
  });

  it('ofrece crédito solo si todas las horas que devuelven algo caen en rangos con crédito', () => {
    const mezclada = ReglaDeCancelacion.crear([
      { desdeHoras: '24', porcentaje: '100', ofreceCredito: true },
      { desdeHoras: '6', porcentaje: '50', ofreceCredito: false },
      { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
    ]);
    const conCancelacionA = (horas: number, regla = mezclada) =>
      calcularCompensacionPorTurnos(regla, {
        turnos: [turno(18, '40'), turno(19, '50')],
        pagado: soles('90'),
        ahora: aLas(horas),
      }).formas;

    // 18:00 con 23 h (50 %, sin crédito) y 19:00 con 24 h (100 %, con crédito).
    expect(conCancelacionA(-5)).toEqual(['DINERO']);
    // Las dos con más de 24 h: las dos ofrecen crédito.
    expect(conCancelacionA(-7)).toEqual(['DINERO', 'CREDITO']);
    // 18:00 en 0 % no devuelve nada, así que no cuenta: 19:00 (50 %) decide.
    expect(conCancelacionA(12.5, PRODUCCION)).toEqual(['DINERO', 'CREDITO']);
    expect(conCancelacionA(12.5)).toEqual(['DINERO']);
  });

  it('sin nada pagado no devuelve ni retiene nada', () => {
    const resultado = calcularCompensacionPorTurnos(PRODUCCION, {
      turnos: [turno(18, '40'), turno(19, '50')],
      pagado: Monto.desdeCentimos(0),
      ahora: aLas(12),
    });

    expect(resultado).toMatchObject({
      formas: [],
      devolucionDelAnticipo: '0.00',
      retenido: '0.00',
      totalADevolver: '0.00',
    });
  });

  it('una reserva que ya empezó no se cancela, aunque le queden horas', () => {
    expect(() =>
      calcularCompensacionPorTurnos(PRODUCCION, {
        turnos: [turno(18, '40'), turno(19, '50')],
        pagado: soles('90'),
        ahora: aLas(18.25),
      }),
    ).toThrow('La reserva ya empezó: ya no se puede cancelar.');
  });

  it('exige al menos un turno, en orden y sin repetir su inicio', () => {
    const calcular = (turnos: ReturnType<typeof turno>[]) => () =>
      calcularCompensacionPorTurnos(PRODUCCION, {
        turnos,
        pagado: Monto.desdeCentimos(0),
        ahora: aLas(0),
      });

    expect(calcular([])).toThrow();
    expect(calcular([turno(19, '50'), turno(18, '40')])).toThrow();
    expect(calcular([turno(18, '40'), turno(18, '40')])).toThrow();
  });

  it('con una sola hora da exactamente lo mismo que el cálculo de siempre', () => {
    for (let caso = 0; caso < 500; caso++) {
      const adelanto = Monto.desdeCentimos(randomInt(0, 50_000));
      const pagado = Monto.desdeCentimos(randomInt(0, 80_000));
      const minutos = randomInt(0, 60 * 48);
      const inicio = aLas(18);
      const ahora = new Date(inicio.getTime() - minutos * 60_000);

      const porTurnos = calcularCompensacionPorTurnos(PRODUCCION, {
        turnos: [{ inicio, adelanto }],
        pagado,
        ahora,
      });
      const deSiempre = calcularCompensacion(PRODUCCION, {
        anticipo: Monto.desdeCentimos(
          Math.min(adelanto.centimos, pagado.centimos),
        ),
        pagado,
        minutosDeAnticipacion: minutos,
      });

      const { turnos, minutosDeAnticipacion, ...total } = porTurnos;
      expect(total).toEqual(deSiempre);
      expect(minutosDeAnticipacion).toBe(minutos);
      expect(turnos).toHaveLength(1);
    }
  });
});
