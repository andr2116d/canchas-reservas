import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import {
  AvisosDePagoDePrueba,
  PasarelaDePrueba,
} from '../../../../test/pagos/dobles/pasarela-de-prueba';
import { PagarReservaUseCase } from './pagar-reserva.use-case';
import { ResolverCobrosSinRespuestaUseCase } from './resolver-cobros-sin-respuesta.use-case';

const VERSION = '2026-11-24';

async function cobroSinRespuesta() {
  const reserva = unaReservaPorPagar();
  const cuentas = new CuentasDePagoEnMemoria([reserva]);
  const pasarela = new PasarelaDePrueba();
  const avisos = new AvisosDePagoDePrueba();
  const reloj = new RelojDePrueba(new Date('2026-12-10T15:00:00Z'));
  pasarela.respuesta = 'SIN_RESPUESTA';
  await new PagarReservaUseCase({
    cuentas,
    ordenes: new OrdenesConQrEnMemoria(cuentas),
    pasarela,
    avisos,
    reloj,
    version: VERSION,
  })
    .ejecutar(7, '7K3Q9X', {
      objetivo: 'ADELANTO',
      medio: 'TARJETA',
      monto: '30',
      token: 'tkn_test_1',
      aceptaCondiciones: true,
      versionDeCondiciones: VERSION,
    })
    .catch(() => undefined);
  const caso = new ResolverCobrosSinRespuestaUseCase(
    cuentas,
    pasarela,
    avisos,
    reloj,
  );
  return { caso, cuentas, pasarela, avisos, reloj, reserva };
}

describe('ResolverCobrosSinRespuestaUseCase', () => {
  it('espera 2 minutos antes de consultar un cobro en curso', async () => {
    const { caso, reloj, cuentas } = await cobroSinRespuesta();
    reloj.avanzarMinutos(1);

    await caso.ejecutar();

    expect(cuentas.intentos[0].estado).toBe('EN_CURSO');
  });

  it('con el cobro aprobado en la pasarela guarda el pago y confirma la reserva', async () => {
    const { caso, reloj, pasarela, avisos, reserva } =
      await cobroSinRespuesta();
    pasarela.respuestaConsultada = {
      aprobado: true,
      codigoDeCargo: 'chr_test_9',
    };
    reloj.avanzarMinutos(3);

    await caso.ejecutar();

    expect(reserva.estado).toBe('CONFIRMADA');
    expect(avisos.enviados).toEqual(['pagada 7K3Q9X 7']);
  });

  it('si la pasarela no tiene el cobro lo da por rechazado y la reserva vuelve a esperar', async () => {
    const { caso, reloj, cuentas, reserva } = await cobroSinRespuesta();
    reloj.avanzarMinutos(3);

    await caso.ejecutar();

    expect(cuentas.intentos[0].estado).toBe('RECHAZADO');
    expect(reserva.estado).toBe('PENDIENTE_DE_PAGO');
  });

  it('pregunta a la pasarela por el intento, desde cuándo se espera y la hora', async () => {
    const { caso, reloj, pasarela } = await cobroSinRespuesta();
    reloj.avanzarMinutos(3);

    await caso.ejecutar();

    expect(pasarela.consultas).toEqual([
      {
        intentoId: 1,
        codigoDeReserva: '7K3Q9X',
        monto: Monto.crear('30'),
        desde: new Date('2026-12-10T15:00:00Z'),
        ahora: new Date('2026-12-10T15:03:00Z'),
      },
    ]);
  });

  it('si la pasarela sigue sin responder lo deja para la próxima vuelta', async () => {
    const { caso, reloj, cuentas, pasarela } = await cobroSinRespuesta();
    pasarela.consultar = () => Promise.reject(new Error('Sin respuesta'));
    reloj.avanzarMinutos(3);

    await caso.ejecutar();

    expect(cuentas.intentos[0].estado).toBe('EN_CURSO');
  });
});
