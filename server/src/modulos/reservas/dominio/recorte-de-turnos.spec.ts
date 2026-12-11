import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  decidirRecorte,
  preverRecorte,
  RecorteCambioError,
  type ReservaParaRecortar,
} from './recorte-de-turnos';

const soles = (valor: string) => Monto.crear(valor);
const hora = (texto: string) => new Date(`2026-12-15T${texto}:00-05:00`);

const REGLA_PRODUCCION = [
  { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
  { desdeHoras: 6, porcentaje: 50, ofreceCredito: false },
  { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
];

function cuatroHoras(
  cambios: Partial<ReservaParaRecortar> = {},
): ReservaParaRecortar {
  return {
    codigo: '7K3Q9X',
    estado: 'CONFIRMADA',
    venceEn: null,
    titular: { id: 10, identidadValidada: true },
    cliente: 'Ana Pérez',
    cancha: 'Cancha 1',
    pagado: soles('160.00'),
    pagos: [{ intentoId: null, medio: 'EFECTIVO', monto: soles('160.00') }],
    rangos: REGLA_PRODUCCION,
    turnos: [
      { inicio: hora('08:00'), fin: hora('09:00'), precio: soles('80.00'), adelanto: soles('40.00') },
      { inicio: hora('09:00'), fin: hora('10:00'), precio: soles('80.00'), adelanto: soles('40.00') },
      { inicio: hora('10:00'), fin: hora('11:00'), precio: soles('80.00'), adelanto: soles('40.00') },
      { inicio: hora('11:00'), fin: hora('12:00'), precio: soles('80.00'), adelanto: soles('40.00') },
    ],
    ...cambios,
  };
}

describe('Recorte de últimos turnos', () => {
  it('en confirmada con adelanto pagado retiene los turnos quitados y deja el saldo para el check-in', () => {
    const prevision = preverRecorte(cuatroHoras(), 2, hora('09:50'));

    expect(prevision).toMatchObject({
      cantidad: 2,
      precioAnterior: '320.00',
      precioNuevo: '160.00',
      adelantoAnterior: '160.00',
      adelantoNuevo: '80.00',
      pagadoAntes: '160.00',
      retenido: '80.00',
      aDevolver: '0.00',
      aCobrarAhora: '0.00',
      saldoRestante: '80.00',
      formas: [],
    });
    expect(prevision.turnosQuitados).toHaveLength(2);
    expect(prevision.turnosRestantes).toHaveLength(2);
  });

  it('en juego (pagada completa) devuelve lo pagado por encima de lo que se queda más lo retenido', () => {
    const reserva = cuatroHoras({
      estado: 'EN_JUEGO',
      pagado: soles('320.00'),
      pagos: [
        { intentoId: null, medio: 'EFECTIVO', monto: soles('160.00') },
        { intentoId: null, medio: 'EFECTIVO', monto: soles('160.00') },
      ],
    });

    const prevision = preverRecorte(reserva, 2, hora('09:50'));

    expect(prevision).toMatchObject({
      precioNuevo: '160.00',
      retenido: '80.00',
      aDevolver: '80.00',
      aCobrarAhora: '0.00',
      saldoRestante: '0.00',
      formas: ['DINERO'],
    });
  });

  it('ofrece crédito solo cuando todas las horas quitadas con devolución de adelanto lo permiten', () => {
    const dosDiasAntes = new Date('2026-12-13T10:00:00-05:00');
    const reserva = cuatroHoras({
      pagado: soles('320.00'),
      pagos: [{ intentoId: 5, medio: 'TARJETA', monto: soles('320.00') }],
    });

    const conCredito = preverRecorte(reserva, 1, dosDiasAntes);
    expect(conCredito).toMatchObject({
      retenido: '0.00',
      aDevolver: '80.00',
      formas: ['A_SUS_MEDIOS', 'CREDITO'],
    });
    expect(conCredito.aSusMedios).toEqual([
      { medio: 'TARJETA', monto: '80.00', vuelveSolo: true },
    ]);

    // A 23:30 h del turno de 10:00 (50%, sin crédito) y 24:30 h del de 11:00 (100%, con crédito): no ofrece crédito.
    const mixto = new Date('2026-12-14T10:30:00-05:00');
    const sinCredito = preverRecorte(reserva, 2, mixto);
    expect(sinCredito.retenido).toBe('20.00');
    expect(sinCredito.aDevolver).toBe('140.00');
    expect(sinCredito.formas).toEqual(['A_SUS_MEDIOS']);
  });

  it('permite entregar la devolución en recepción en el acto solo si el titular tiene identidad validada', () => {
    const reserva = cuatroHoras({
      estado: 'EN_JUEGO',
      pagado: soles('320.00'),
      titular: { id: 10, identidadValidada: false },
    });

    expect(() =>
      decidirRecorte(reserva, hora('09:50'), {
        cantidad: 2,
        totalADevolver: '80.00',
        retenido: '80.00',
        forma: 'DINERO',
        entregaEnElActo: { metodo: 'EFECTIVO' },
      }),
    ).toThrow(ConflictoError);

    const validado = { ...reserva, titular: { id: 10, identidadValidada: true } };
    const decision = decidirRecorte(validado, hora('09:50'), {
      cantidad: 2,
      totalADevolver: '80.00',
      retenido: '80.00',
      forma: 'DINERO',
      entregaEnElActo: { metodo: 'EFECTIVO' },
    });
    expect(decision.entregaEnElActo).toMatchObject({
      metodo: 'EFECTIVO',
      monto: soles('80.00'),
      redondeo: Monto.desdeCentimos(0),
    });
  });

  it('lo que vuelve a una tarjeta no se entrega en recepción; lo pagado en el local sí', () => {
    const reserva = cuatroHoras({
      estado: 'EN_JUEGO',
      pagado: soles('320.00'),
      pagos: [
        { intentoId: null, medio: 'EFECTIVO', monto: soles('240.00') },
        { intentoId: 7, medio: 'TARJETA', monto: soles('80.00') },
      ],
    });
    const pedido = { cantidad: 2, totalADevolver: '80.00', retenido: '80.00' };

    expect(preverRecorte(reserva, 2, hora('09:50')).formas).toEqual(['A_SUS_MEDIOS']);
    expect(() =>
      decidirRecorte(reserva, hora('09:50'), { ...pedido, forma: 'DINERO' }),
    ).toThrow(ReglaInvalidaError);
    expect(
      decidirRecorte(reserva, hora('09:50'), { ...pedido, forma: 'A_SUS_MEDIOS' })
        .devolucionesPorLaPasarela,
    ).toEqual([{ intentoId: 7, medio: 'TARJETA', monto: soles('80.00') }]);
  });

  it('lo pagado con crédito vuelve solo al crédito, nunca en recepción', () => {
    const reserva = cuatroHoras({
      estado: 'EN_JUEGO',
      pagado: soles('320.00'),
      pagos: [
        { intentoId: null, medio: 'EFECTIVO', monto: soles('240.00') },
        { intentoId: null, medio: 'CREDITO', monto: soles('80.00') },
      ],
    });
    const pedido = { cantidad: 2, totalADevolver: '80.00', retenido: '80.00' };

    expect(preverRecorte(reserva, 2, hora('09:50')).formas).toEqual(['A_SUS_MEDIOS']);
    expect(
      decidirRecorte(reserva, hora('09:50'), { ...pedido, forma: 'A_SUS_MEDIOS' }),
    ).toMatchObject({
      devolucionAlCredito: soles('80.00'),
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
    });
  });

  it('si cambió lo retenido o a devolver entre la consulta y la confirmación, rechaza con la previsión nueva', () => {
    const reserva = cuatroHoras({ pagado: soles('320.00') });

    expect(() =>
      decidirRecorte(reserva, hora('09:50'), {
        cantidad: 2,
        totalADevolver: '120.00',
        retenido: '40.00',
        forma: 'DINERO',
      }),
    ).toThrow(RecorteCambioError);
  });

  it('en confirmada permite opcionalmente cobrar parte o todo el saldo en el momento, sin pasarse', () => {
    const decision = decidirRecorte(cuatroHoras(), hora('09:50'), {
      cantidad: 2,
      totalADevolver: '0.00',
      retenido: '80.00',
      cobro: {
        monto: '80.00',
        metodo: 'YAPE',
        numeroOperacion: '99123456',
        evidenciaId: 1,
      },
    });
    expect(decision.cobro).toMatchObject({
      monto: soles('80.00'),
      metodo: 'YAPE',
      numeroOperacion: '99123456',
    });

    expect(() =>
      decidirRecorte(cuatroHoras(), hora('09:50'), {
        cantidad: 2,
        totalADevolver: '0.00',
        retenido: '80.00',
        cobro: { monto: '90.00', metodo: 'EFECTIVO' },
      }),
    ).toThrow(ReglaInvalidaError);
  });

  it('rechaza estados no permitidos, reservas de un solo turno, quitar todos o quitar uno ya empezado', () => {
    expect(() =>
      preverRecorte(cuatroHoras({ estado: 'PENDIENTE_DE_PAGO' }), 1, hora('07:00')),
    ).toThrow(ConflictoError);

    expect(() =>
      preverRecorte(
        cuatroHoras({ turnos: [cuatroHoras().turnos[0]] }),
        1,
        hora('07:00'),
      ),
    ).toThrow(ConflictoError);

    expect(() => preverRecorte(cuatroHoras(), 4, hora('07:00'))).toThrow(
      ConflictoError,
    );

    expect(() => preverRecorte(cuatroHoras(), 2, hora('10:05'))).toThrow(
      ConflictoError,
    );
  });
});
