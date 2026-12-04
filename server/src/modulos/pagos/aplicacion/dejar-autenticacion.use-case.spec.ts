import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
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
import {
  DejarAutenticacionUseCase,
  VERIFICACION_DEJADA,
} from './dejar-autenticacion.use-case';
import { PagarReservaUseCase } from './pagar-reserva.use-case';

const VERSION = '2026-11-24';

async function unCobroEsperandoAlBanco(reserva = unaReservaPorPagar()) {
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
    medio: 'TARJETA',
    monto: '30',
    token: 'tkn_test_1',
    aceptaCondiciones: true,
    versionDeCondiciones: VERSION,
  });
  const caso = new DejarAutenticacionUseCase(cuentas, avisos, reloj);
  return { caso, cuentas, avisos, reloj, reserva };
}

describe('DejarAutenticacionUseCase', () => {
  it('rechaza el cobro sin cobrar y la reserva vuelve a esperar el pago', async () => {
    const { caso, cuentas, reserva } = await unCobroEsperandoAlBanco();

    const resultado = await caso.ejecutar(7, '7K3Q9X');

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: VERIFICACION_DEJADA,
      pideAutenticacion: false,
    });
    expect(cuentas.intentos[0].estado).toBe('RECHAZADO');
    expect(reserva.estado).toBe('PENDIENTE_DE_PAGO');
  });

  it('si el plazo para pagar ya pasó, la reserva vence y se avisa', async () => {
    const { caso, reloj, avisos } = await unCobroEsperandoAlBanco();
    reloj.avanzarMinutos(11);

    const resultado = await caso.ejecutar(7, '7K3Q9X');

    expect(resultado.estado).toBe('EXPIRADA');
    expect(avisos.enviados).toEqual(['vencida 7K3Q9X 7']);
  });

  it('un cobro que ya se reenvió con la verificación no se puede dejar', async () => {
    const { caso, cuentas } = await unCobroEsperandoAlBanco();
    cuentas.intentos[0].autenticacionEnviadaEn = new Date(
      '2026-12-10T15:01:00Z',
    );

    await expect(caso.ejecutar(7, '7K3Q9X')).rejects.toBeInstanceOf(
      ConflictoError,
    );
    expect(cuentas.intentos[0].estado).toBe('EN_CURSO');
  });

  it('la reserva de otro titular no existe', async () => {
    const { caso } = await unCobroEsperandoAlBanco();

    await expect(caso.ejecutar(8, '7K3Q9X')).rejects.toBeInstanceOf(
      ReservaNoEncontradaError,
    );
  });
});
