import {
  conciliarCaja,
  resumirCaja,
  type MovimientoDeCaja,
} from './resumen-de-caja';

const movimiento = (
  concepto: MovimientoDeCaja['concepto'],
  metodo: MovimientoDeCaja['metodo'],
  centimos: number,
): MovimientoDeCaja => ({
  concepto,
  metodo,
  centimos,
  numeroOperacion: '123456',
  hora: new Date(),
});

describe('Resumen de caja', () => {
  it('separa conceptos y métodos y resta las devoluciones entregadas', () => {
    const resumen = resumirCaja([
      movimiento('ADELANTO', 'EFECTIVO', 1234),
      movimiento('ADELANTO', 'EFECTIVO', 1),
      movimiento('DEVOLUCION', 'EFECTIVO', 50),
      movimiento('SALDO', 'YAPE', 2000),
      movimiento('MATERIAL', 'PLIN', 321),
    ]);
    expect(resumen.efectivoEsperado).toBe(1185);
    expect(resumen.filas).toHaveLength(12);
    expect(resumen.filas).toEqual(
      expect.arrayContaining([
        {
          concepto: 'ADELANTO',
          metodo: 'EFECTIVO',
          cobrado: 1235,
          devuelto: 0,
          neto: 1235,
        },
        {
          concepto: 'DEVOLUCION',
          metodo: 'EFECTIVO',
          cobrado: 0,
          devuelto: 50,
          neto: -50,
        },
        {
          concepto: 'SALDO',
          metodo: 'YAPE',
          cobrado: 2000,
          devuelto: 0,
          neto: 2000,
        },
        {
          concepto: 'MATERIAL',
          metodo: 'PLIN',
          cobrado: 321,
          devuelto: 0,
          neto: 321,
        },
      ]),
    );
    expect(resumen.operaciones.map(({ metodo }) => metodo)).toEqual([
      'YAPE',
      'PLIN',
    ]);
  });
});

describe('Diferencia de caja', () => {
  it.each([
    [110, 10],
    [100, 0],
    [99, -1],
  ])('calcula la diferencia para %s céntimos', (contado, diferencia) => {
    expect(conciliarCaja(100, contado, 'Conteo revisado').diferencia).toBe(
      diferencia,
    );
  });

  it('admite cero y exige una observación de al menos diez caracteres ante un descuadre', () => {
    expect(conciliarCaja(0, 0).observacion).toBeNull();
    expect(() => conciliarCaja(100, 0, '  corto  ')).toThrow(
      'Revisa los datos marcados.',
    );
  });
});
