import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  CuentasDePagoEnMemoria,
  unaReservaPorPagar,
} from '../../../../test/pagos/dobles/cuentas-de-pago-en-memoria';
import { OrdenesConQrEnMemoria } from '../../../../test/pagos/dobles/ordenes-con-qr-en-memoria';
import {
  AvisosDePagoDePrueba,
  PasarelaDePrueba,
} from '../../../../test/pagos/dobles/pasarela-de-prueba';
import { ImagenDelQrUseCase } from './imagen-del-qr.use-case';
import { PagarReservaUseCase } from './pagar-reserva.use-case';

function preparar() {
  const cuentas = new CuentasDePagoEnMemoria([unaReservaPorPagar()]);
  const ordenes = new OrdenesConQrEnMemoria(cuentas);
  const pasarela = new PasarelaDePrueba();
  const pagar = new PagarReservaUseCase({
    cuentas,
    ordenes,
    pasarela,
    avisos: new AvisosDePagoDePrueba(),
    reloj: new RelojDePrueba(new Date('2026-12-10T15:00:00Z')),
    version: '2026-11-24',
  });
  return { pagar, pasarela, caso: new ImagenDelQrUseCase(ordenes, pasarela) };
}

describe('ImagenDelQrUseCase', () => {
  it('da la imagen del QR en curso de la reserva', async () => {
    const { pagar, caso } = preparar();
    await pagar.ejecutar(7, '7K3Q9X', {
      objetivo: 'ADELANTO',
      medio: 'BILLETERA',
      monto: '30',
      token: '',
      aceptaCondiciones: true,
      versionDeCondiciones: '2026-11-24',
    });

    await expect(caso.ejecutar(7, '7K3Q9X')).resolves.toEqual({
      tipo: 'image/png',
      contenido: Buffer.from('png'),
    });
  });

  it('sin un QR en curso responde que no hay QR por pagar', async () => {
    await expect(preparar().caso.ejecutar(7, '7K3Q9X')).rejects.toThrow(
      new ConflictoError('Esta reserva no tiene un QR por pagar.', {}),
    );
  });

  it('una reserva ajena o un código inválido no existen', async () => {
    const { caso } = preparar();

    await expect(caso.ejecutar(8, '7K3Q9X')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(caso.ejecutar(7, '../x')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });
});
