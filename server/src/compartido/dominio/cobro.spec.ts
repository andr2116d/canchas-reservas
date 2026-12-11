import { ReglaInvalidaError } from './dominio.error';
import { metodoDelLocal, validarCobro, validarCobroPresencial } from './cobro';
import { Monto } from './monto.value-object';

const soles = (texto: string) => Monto.crear(texto);
const sinMasReglas = () => undefined;

function erroresDe(accion: () => unknown): Record<string, string> {
  try {
    accion();
  } catch (error) {
    if (error instanceof ReglaInvalidaError) return error.errores;
    throw error;
  }
  return {};
}

describe('metodoDelLocal', () => {
  it('conserva el efectivo, Yape o Plin con que se cobró en el local', () => {
    expect(metodoDelLocal('YAPE')).toBe('YAPE');
  });

  it('no propone la tarjeta ni el crédito para cobrar o devolver en el local', () => {
    expect(metodoDelLocal('TARJETA')).toBeNull();
    expect(metodoDelLocal('CREDITO')).toBeNull();
  });
});

describe('validarCobro en efectivo', () => {
  const saldo = { monto: soles('37.75'), sentido: 'COBRO' as const };
  const pendiente = { monto: soles('37.75'), sentido: 'DEVOLUCION' as const };

  it('un saldo con céntimos sueltos se cobra a 10 céntimos hacia abajo y guarda el redondeo', () => {
    const cobro = validarCobro(
      { monto: '37.70', metodo: 'EFECTIVO' },
      sinMasReglas,
      undefined,
      saldo,
    );

    expect(cobro.monto.enSoles()).toBe('37.75');
    expect(cobro.redondeo.enSoles()).toBe('0.05');
  });

  it('una devolución con céntimos sueltos se entrega a 10 céntimos hacia arriba y guarda el redondeo', () => {
    const devolucion = validarCobro(
      { monto: '37.80', metodo: 'EFECTIVO' },
      sinMasReglas,
      undefined,
      pendiente,
    );

    expect(devolucion.monto.enSoles()).toBe('37.75');
    expect(devolucion.redondeo.enSoles()).toBe('0.05');
  });

  it('una parte en efectivo que se puede dar con monedas no lleva redondeo', () => {
    const parte = validarCobro(
      { monto: '20', metodo: 'EFECTIVO' },
      sinMasReglas,
      undefined,
      pendiente,
    );

    expect(parte.monto.enSoles()).toBe('20.00');
    expect(parte.redondeo.centimos).toBe(0);
  });

  it('no acepta en efectivo céntimos que no existen en monedas y dice cuánto se cobra', () => {
    expect(
      erroresDe(() =>
        validarCobro(
          { monto: '37.75', metodo: 'EFECTIVO' },
          sinMasReglas,
          undefined,
          saldo,
        ),
      ),
    ).toEqual({
      monto:
        'En efectivo se cobran S/ 37.70: no hay monedas de 1 ni de 5 céntimos.',
    });
    expect(
      erroresDe(() =>
        validarCobro({ monto: '43.75', metodo: 'EFECTIVO' }, sinMasReglas),
      ),
    ).toEqual({
      monto:
        'En efectivo usa múltiplos de 10 céntimos: no hay monedas de 1 ni de 5 céntimos.',
    });
  });

  it('con Yape o Plin se cobran los céntimos exactos, sin redondeo', () => {
    const cobro = validarCobro(
      { monto: '37.75', metodo: 'YAPE', numeroOperacion: 'op1' },
      sinMasReglas,
      undefined,
      saldo,
    );

    expect(cobro.monto.enSoles()).toBe('37.75');
    expect(cobro.redondeo.centimos).toBe(0);
  });

  it('las reglas de quien cobra ven el monto que cuenta para la reserva', () => {
    const vistos: string[] = [];

    validarCobro(
      { monto: '37.70', metodo: 'EFECTIVO' },
      (monto) => vistos.push(monto.enSoles()),
      undefined,
      saldo,
    );

    expect(vistos).toEqual(['37.75']);
  });
});

describe('validarCobroPresencial con billetera digital', () => {
  it('exige código numérico de 6 a 10 dígitos y captura en Yape', () => {
    expect(
      erroresDe(() =>
        validarCobroPresencial(
          { monto: '50.00', metodo: 'YAPE', numeroOperacion: 'abc123' },
          sinMasReglas,
        ),
      ),
    ).toEqual({
      numeroOperacion:
        'Ingresa un número de operación de Yape válido (6 a 10 dígitos).',
      evidenciaId: 'Sube la captura del comprobante de pago.',
    });

    const valido = validarCobroPresencial(
      {
        monto: '50.00',
        metodo: 'YAPE',
        numeroOperacion: ' 12345678 ',
        evidenciaId: 12,
      },
      sinMasReglas,
    );
    expect(valido.numeroOperacion).toBe('12345678');
    expect(valido.evidenciaId).toBe(12);
  });

  it('valida formato estricto y captura en Plin, pero en efectivo no pide foto ni operación', () => {
    expect(
      erroresDe(() =>
        validarCobroPresencial(
          { monto: '50.00', metodo: 'PLIN', numeroOperacion: 'pagado' },
          sinMasReglas,
        ),
      ),
    ).toEqual({
      numeroOperacion:
        'Ingresa un número de operación de Plin válido (6 a 20 caracteres, sin espacios).',
      evidenciaId: 'Sube la captura del comprobante de pago.',
    });

    const plin = validarCobroPresencial(
      {
        monto: '50.00',
        metodo: 'PLIN',
        numeroOperacion: 'op123456',
        evidenciaId: 9,
      },
      sinMasReglas,
    );
    expect(plin.numeroOperacion).toBe('OP123456');

    const efectivo = validarCobroPresencial(
      { monto: '50.00', metodo: 'EFECTIVO' },
      sinMasReglas,
    );
    expect(efectivo.evidenciaId).toBeNull();
  });
});
