import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { OrdenesConQr } from './ordenes-con-qr.port';
import type { ImagenDelQr, PasarelaDePagos } from './pasarela-de-pagos.port';

/** La imagen del QR en curso de una reserva del titular, traída de la pasarela por el server. */
export class ImagenDelQrUseCase {
  constructor(
    private readonly ordenes: OrdenesConQr,
    private readonly pasarela: Pick<PasarelaDePagos, 'imagenDelQr'>,
  ) {}

  async ejecutar(titularId: number, codigo: string): Promise<ImagenDelQr> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const enCurso = await this.ordenes.deLaReserva(titularId, codigo);
    if (!enCurso?.qr)
      throw new ConflictoError('Esta reserva no tiene un QR por pagar.', {});
    return this.pasarela.imagenDelQr(enCurso.qr).catch(() => {
      throw new ConflictoError(
        'No se pudo mostrar el QR. Vuelve a cargar la página.',
        {},
      );
    });
  }
}
