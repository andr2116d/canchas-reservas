import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import {
  AvisosDePagoDePrueba,
  PasarelaDePrueba,
} from '../../../../test/pagos/dobles/pasarela-de-prueba';
import { AutenticarPagoUseCase } from './autenticar-pago.use-case';
import { SIN_AUTENTICACION } from './cobrar-intento';
import { PagarReservaUseCase } from './pagar-reserva.use-case';

const VERSION = '2026-11-24';
const DEL_BANCO = {
  eci: '05',
  xid: 'xid-1',
  cavv: 'cavv-1',
  protocolVersion: '2.1.0',
  directoryServerTransactionId: 'ds-1',
};

async function unCobroEsperandoAlBanco(medio: 'TARJETA' | 'YAPE' = 'TARJETA') {
  const reserva = unaReservaPorPagar();
  const cuentas = new CuentasDePagoEnMemoria([reserva]);
  const pasarela = new PasarelaDePrueba();
  const avisos = new AvisosDePagoDePrueba();
  const reloj = new RelojDePrueba(new Date('2026-12-10T15:00:00Z'));
  pasarela.respuesta = { aprobado: false, pideAutenticacion: true };
  await new PagarReservaUseCase({
    cuentas,
    ordenes: new OrdenesConQrEnMemoria(cuentas),
    pasarela,
    avisos,
    reloj,
    version: VERSION,
  }).ejecutar(7, '7K3Q9X', {
    objetivo: 'ADELANTO',
    medio,
    monto: '30',
    token: 'tkn_test_1',
    aceptaCondiciones: true,
    versionDeCondiciones: VERSION,
  });
  pasarela.respuesta = { aprobado: true, codigoDeCargo: 'chr_test_3ds' };
  const caso = new AutenticarPagoUseCase({ cuentas, pasarela, avisos, reloj });
  return { caso, cuentas, pasarela, avisos, reloj, reserva };
}

const conElBanco = {
  token: 'tkn_test_1',
  dispositivo: 'huella-1',
  autenticacion: DEL_BANCO,
};

describe('AutenticarPagoUseCase', () => {
  it('vuelve a pedir el cobro con lo que respondió el banco y confirma la reserva', async () => {
    const { caso, pasarela, reserva, avisos } = await unCobroEsperandoAlBanco();

    const resultado = await caso.ejecutar(7, '7K3Q9X', conElBanco);

    expect(resultado).toMatchObject({
      estado: 'CONFIRMADA',
      aprobado: true,
      pideAutenticacion: false,
    });
    expect(pasarela.cobros[1]).toMatchObject({
      intentoId: 1,
      medio: 'TARJETA',
      token: 'tkn_test_1',
      dispositivo: 'huella-1',
      autenticacion: DEL_BANCO,
    });
    expect(pasarela.cobros[1].monto.enSoles()).toBe('30.00');
    expect(reserva.estado).toBe('CONFIRMADA');
    expect(avisos.enviados).toEqual(['pagada 7K3Q9X 7']);
  });

  it('se reenvía una sola vez: el segundo envío no cobra otra vez', async () => {
    const { caso, pasarela } = await unCobroEsperandoAlBanco();
    await caso.ejecutar(7, '7K3Q9X', conElBanco);

    await expect(caso.ejecutar(7, '7K3Q9X', conElBanco)).rejects.toBeInstanceOf(
      ConflictoError,
    );
    expect(pasarela.cobros).toHaveLength(2);
  });

  it('si el banco vuelve a pedir la verificación, el cobro queda rechazado sin cobrar', async () => {
    const { caso, pasarela, cuentas, reserva } =
      await unCobroEsperandoAlBanco();
    pasarela.respuesta = { aprobado: false, pideAutenticacion: true };

    const resultado = await caso.ejecutar(7, '7K3Q9X', conElBanco);

    expect(resultado).toMatchObject({
      aprobado: false,
      mensaje: SIN_AUTENTICACION,
      pideAutenticacion: false,
    });
    expect(cuentas.intentos[0].estado).toBe('RECHAZADO');
    expect(reserva.pagos).toEqual([]);
  });

  it('pasados 6 minutos el token ya venció: no se reenvía', async () => {
    const { caso, reloj, pasarela } = await unCobroEsperandoAlBanco();
    reloj.avanzarMinutos(7);

    await expect(caso.ejecutar(7, '7K3Q9X', conElBanco)).rejects.toBeInstanceOf(
      ConflictoError,
    );
    expect(pasarela.cobros).toHaveLength(1);
  });

  it('sin un cobro esperando al banco no hay nada que verificar', async () => {
    const { caso, cuentas } = await unCobroEsperandoAlBanco();
    cuentas.intentos[0].autenticacionPedidaEn = null;

    await expect(caso.ejecutar(7, '7K3Q9X', conElBanco)).rejects.toBeInstanceOf(
      ConflictoError,
    );
  });

  it('la reserva de otro titular no existe', async () => {
    const { caso } = await unCobroEsperandoAlBanco();

    await expect(caso.ejecutar(8, '7K3Q9X', conElBanco)).rejects.toBeInstanceOf(
      ReservaNoEncontradaError,
    );
    await expect(caso.ejecutar(7, 'no-es', conElBanco)).rejects.toBeInstanceOf(
      ReservaNoEncontradaError,
    );
  });

  it('reenvía el cobro con el mismo correo indicado para el pago', async () => {
    const { caso, pasarela } = await unCobroEsperandoAlBanco();

    await caso.ejecutar(7, '7K3Q9X', {
      ...conElBanco,
      correo: 'otro@correo.pe',
    });

    expect(pasarela.cobros[1].pagador.correo).toBe('otro@correo.pe');
  });

  it('un correo inválido se rechaza sin tomar el cobro: la verificación se puede reenviar', async () => {
    const { caso, cuentas } = await unCobroEsperandoAlBanco();

    await expect(
      caso.ejecutar(7, '7K3Q9X', { ...conElBanco, correo: 'no-es' }),
    ).rejects.toThrow(ReglaInvalidaError);

    expect(cuentas.intentos[0].autenticacionEnviadaEn).toBeNull();
  });
});
