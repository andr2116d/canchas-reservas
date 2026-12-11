import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import {
  type PedidoDePago,
  type SituacionDelPago,
  decidirApertura,
  decidirResultado,
} from './apertura-del-cobro';

const soles = (texto: string) => Monto.crear(texto);
const cero = Monto.desdeCentimos(0);
const AHORA = new Date('2026-12-10T15:00:00Z');
const VERSION = '2026-11-24';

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

const abrir = (
  situacion = unaSituacion(),
  pedido = unPedido(),
  correoDeLaCuenta = 'ana@correo.pe',
) =>
  decidirApertura(situacion, pedido, {
    ahora: AHORA,
    versionVigente: VERSION,
    correoDeLaCuenta,
    largoMaximoDelCorreo: 50,
  });

const mensajeDe = (accion: () => unknown) => {
  try {
    accion();
  } catch (error) {
    if (error instanceof ReglaInvalidaError) return error.errores;
    if (error instanceof ConflictoError) return error.message;
    throw error;
  }
  throw new Error('No lanzó ningún error');
};

describe('Apertura del cobro', () => {
  it('cobra la parte pedida a la pasarela', () => {
    const apertura = abrir();

    expect(apertura).toMatchObject({ tipo: 'COBRAR', monto: soles('30') });
  });

  it('acepta una boleta sin documento por un cobro de exactamente S/ 700', () => {
    const situacion = unaSituacion({
      precio: soles('1300'),
      adelanto: soles('700'),
    });
    const pedido = unPedido({ monto: '700', boletaSinDocumento: true });
    expect(abrir(situacion, pedido)).toMatchObject({
      boletaSinDocumento: true,
    });
  });

  it.each([
    { monto: '700.01', factura: undefined, mensaje: '700' },
    {
      monto: '30',
      factura: { ruc: '20100066603', razonSocial: 'Empresa de prueba' },
      mensaje: 'boleta o factura',
    },
  ])(
    'rechaza la boleta sin documento si el importe excede el límite o se pidió factura ($mensaje)',
    ({ monto, factura, mensaje }) => {
      expect(
        mensajeDe(() =>
          abrir(
            unaSituacion({ precio: soles('1300'), adelanto: soles(monto) }),
            unPedido({ monto, boletaSinDocumento: true, factura }),
          ),
        ),
      ).toMatchObject({ boletaSinDocumento: expect.stringContaining(mensaje) });
    },
  );

  it('usa primero el crédito y cobra solo lo que falta', () => {
    const apertura = abrir(
      unaSituacion({ creditoDisponible: soles('20') }),
      unPedido({ monto: '10' }),
    );

    expect(apertura.credito.enSoles()).toBe('20.00');
    expect(apertura.tipo === 'COBRAR' && apertura.monto.enSoles()).toBe(
      '10.00',
    );
  });

  it('si el crédito cubre lo elegido confirma sin pasar por la pasarela', () => {
    const apertura = abrir(unaSituacion({ creditoDisponible: soles('40') }));

    expect(apertura.tipo).toBe('CONFIRMAR_CON_CREDITO');
    expect(apertura.credito.enSoles()).toBe('30.00');
  });

  it('pide aceptar la regla de cancelación de la reserva', () => {
    expect(
      mensajeDe(() =>
        abrir(unaSituacion(), unPedido({ aceptaCondiciones: false })),
      ),
    ).toEqual({
      aceptaCondiciones: 'Acepta la regla de cancelación de esta reserva.',
    });
  });

  it('pide recargar si las condiciones cambiaron', () => {
    expect(
      mensajeDe(() =>
        abrir(unaSituacion(), unPedido({ versionDeCondiciones: '2020-01-01' })),
      ),
    ).toBe('Las condiciones cambiaron. Recarga la página y revísalas.');
  });

  it('reúne los errores de cada campo', () => {
    expect(
      mensajeDe(() =>
        abrir(unaSituacion(), unPedido({ monto: '31', token: ' ' })),
      ),
    ).toEqual({
      monto: 'El monto no puede pasar de S/ 30.00, lo que falta pagar.',
      token: 'Vuelve a ingresar los datos del pago.',
    });
  });

  it('cobra con el correo de la cuenta o con el indicado para el pago', () => {
    expect(abrir()).toMatchObject({ correo: 'ana@correo.pe' });
    expect(
      abrir(unaSituacion(), unPedido({ correo: 'Otro@Correo.pe' })),
    ).toMatchObject({ correo: 'otro@correo.pe' });
  });

  it('si el correo de la cuenta pasa de 50 caracteres, pide otro junto a los demás errores', () => {
    const largo = `${'a'.repeat(45)}@correo.pe`;

    expect(
      mensajeDe(() => abrir(unaSituacion(), unPedido({ monto: 'x' }), largo)),
    ).toEqual({
      monto: expect.any(String),
      correo:
        'El correo de la cuenta tiene más de 50 caracteres y la pasarela no lo acepta. Ingresa otro para este pago.',
    });
  });

  it('confirmar solo con crédito no necesita correo', () => {
    const conCredito = unaSituacion({ creditoDisponible: Monto.crear('30') });

    expect(
      abrir(conCredito, unPedido(), `${'a'.repeat(45)}@correo.pe`),
    ).toMatchObject({
      tipo: 'CONFIRMAR_CON_CREDITO',
    });
  });

  it('con QR no pide token: la orden la crea el server', () => {
    expect(
      abrir(unaSituacion(), unPedido({ medio: 'BILLETERA', token: '' })),
    ).toMatchObject({
      tipo: 'COBRAR',
      medio: 'BILLETERA',
      monto: soles('30'),
    });
  });

  it('con QR pide que queden al menos 2 minutos del plazo para escanearlo', () => {
    const casiVencida = unaSituacion({
      venceEn: new Date('2026-12-10T15:01:59Z'),
    });

    expect(
      mensajeDe(() =>
        abrir(casiVencida, unPedido({ medio: 'BILLETERA', token: '' })),
      ),
    ).toBe(
      'Queda muy poco tiempo para pagar con QR. Paga esta parte con tarjeta o Yape.',
    );
  });

  it('si se pide factura, la guarda con el RUC, la razón social y la dirección de la empresa', () => {
    const apertura = abrir(
      unaSituacion(),
      unPedido({
        factura: {
          ruc: ' 20131312955 ',
          razonSocial: 'Deportes  del Norte S.A.C.',
          direccion: '',
        },
      }),
    );

    expect(apertura).toMatchObject({
      factura: {
        ruc: '20131312955',
        razonSocial: 'Deportes del Norte S.A.C.',
        direccion: null,
      },
    });
    expect(abrir()).toMatchObject({ factura: null });
  });

  it('una factura con RUC o razón social inválidos no cobra y dice qué falta', () => {
    expect(
      mensajeDe(() =>
        abrir(
          unaSituacion(),
          unPedido({ factura: { ruc: '20131312956', razonSocial: '' } }),
        ),
      ),
    ).toEqual({
      facturaRuc: 'El RUC no es válido: revisa sus dígitos.',
      facturaRazonSocial: 'Ingresa la razón social.',
    });
  });

  it('no cobra una reserva vencida', () => {
    expect(mensajeDe(() => abrir(unaSituacion({ venceEn: AHORA })))).toBe(
      'La reserva venció. Crea una nueva.',
    );
  });

  it('no cobra mientras otro cobro de la reserva espera respuesta', () => {
    expect(
      mensajeDe(() =>
        abrir(unaSituacion({ estado: 'PENDIENTE_DE_VALIDACION' })),
      ),
    ).toBe('Ya hay un pago en curso de esta reserva. Espera su resultado.');
  });

  it('no cobra en línea una reserva que no espera pago o que se separó en el local', () => {
    const mensaje = 'Esta reserva no tiene un pago en línea pendiente.';

    expect(mensajeDe(() => abrir(unaSituacion({ estado: 'CONFIRMADA' })))).toBe(
      mensaje,
    );
    expect(mensajeDe(() => abrir(unaSituacion({ canal: 'RECEPCION' })))).toBe(
      mensaje,
    );
  });
});

describe('Resultado del cobro', () => {
  const unCobro = { objetivo: 'ADELANTO' as const, monto: soles('30') };

  it('un cobro aprobado se guarda como adelanto y confirma la reserva', () => {
    const resultado = decidirResultado(unaSituacion(), unCobro, {
      aprobado: true,
      ahora: AHORA,
    });

    expect(resultado.estado).toBe('CONFIRMADA');
    expect(resultado.pagos.map(({ concepto }) => concepto)).toEqual([
      'ADELANTO',
    ]);
  });

  it('un cobro rechazado no guarda pagos y la reserva sigue esperando', () => {
    const resultado = decidirResultado(unaSituacion(), unCobro, {
      aprobado: false,
      ahora: AHORA,
    });

    expect(resultado).toEqual({ estado: 'PENDIENTE_DE_PAGO', pagos: [] });
  });

  it('un cobro rechazado después del plazo deja la reserva vencida', () => {
    const resultado = decidirResultado(
      unaSituacion({ pagado: soles('10') }),
      unCobro,
      { aprobado: false, ahora: new Date('2026-12-10T15:20:00Z') },
    );

    expect(resultado.estado).toBe('EXPIRADA');
  });
});
