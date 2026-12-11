import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  type PedidoDePago,
  type SituacionDelPago,
  decidirApertura,
} from './apertura-del-cobro';

const soles = (texto: string) => Monto.crear(texto);
const cero = Monto.desdeCentimos(0);
const AHORA = new Date('2026-12-10T15:00:00Z');
const VERSION = '2026-12-11-2';

const unaSituacion = (
  cambios: Partial<SituacionDelPago> = {},
): SituacionDelPago => ({
  estado: 'PENDIENTE_DE_PAGO',
  canal: 'WEB',
  precio: soles('60'),
  adelanto: soles('30'),
  venceEn: new Date('2026-12-10T15:10:00Z'),
  pagado: cero,
  cobrosAprobados: 0,
  creditoDisponible: cero,
  ...cambios,
});

const unPedido = (cambios: Partial<PedidoDePago> = {}): PedidoDePago => ({
  objetivo: 'ADELANTO',
  medio: 'TARJETA',
  monto: '30',
  token: 'tkn_test_123',
  aceptaCondiciones: true,
  versionDeCondiciones: VERSION,
  ...cambios,
});

const abrirSinQr = (situacion = unaSituacion(), pedido = unPedido()) =>
  decidirApertura(situacion, pedido, {
    ahora: AHORA,
    versionVigente: VERSION,
    correoDeLaCuenta: 'ana@correo.pe',
    largoMaximoDelCorreo: 50,
    pagoConQr: false,
  });

const erroresDe = (accion: () => unknown) => {
  try {
    accion();
  } catch (error) {
    if (error instanceof ReglaInvalidaError) return error.errores;
    throw error;
  }
  throw new Error('No lanzó ReglaInvalidaError');
};

describe('Apertura del cobro sin QR', () => {
  it('rechaza BILLETERA en el campo medio, incluso si el crédito cubre todo', () => {
    const esperado = {
      medio:
        'El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.',
    };

    expect(
      erroresDe(() =>
        abrirSinQr(unaSituacion(), unPedido({ medio: 'BILLETERA', token: '' })),
      ),
    ).toEqual(esperado);
    expect(
      erroresDe(() =>
        abrirSinQr(
          unaSituacion({ creditoDisponible: soles('30') }),
          unPedido({ medio: 'BILLETERA', token: '' }),
        ),
      ),
    ).toEqual(esperado);
  });

  it('con un cobro aprobado exige completar lo que falta en el segundo pago', () => {
    expect(
      erroresDe(() =>
        abrirSinQr(unaSituacion({ cobrosAprobados: 1 }), unPedido({ monto: '10' })),
      ),
    ).toEqual({
      monto: 'El segundo pago debe completar lo que falta: S/ 30.00.',
    });
    expect(
      abrirSinQr(unaSituacion({ cobrosAprobados: 1 }), unPedido({ monto: '30' })),
    ).toMatchObject({ tipo: 'COBRAR', monto: soles('30') });
  });

  it('con dos cobros aprobados no admite un tercer pago', () => {
    expect(
      erroresDe(() =>
        abrirSinQr(unaSituacion({ cobrosAprobados: 2 }), unPedido({ monto: '30' })),
      ),
    ).toEqual({
      monto: 'Ya se hicieron los 2 pagos permitidos.',
    });
  });

  it('permite pagar en dos partes empezando por Yape y completando con tarjeta', () => {
    expect(
      abrirSinQr(
        unaSituacion(),
        unPedido({ medio: 'YAPE', monto: '12.50' }),
      ),
    ).toMatchObject({ tipo: 'COBRAR', medio: 'YAPE', monto: soles('12.50') });
  });
});
