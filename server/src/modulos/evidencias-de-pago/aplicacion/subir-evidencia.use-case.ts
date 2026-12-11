import { randomUUID } from 'node:crypto';
import type { AlmacenDeEvidencias } from '../../../compartido/aplicacion/almacen-de-evidencias.port';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { fechaEnLima } from '../../../compartido/dominio/momento-en-lima';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { EvidenciasDePagoRepository } from '../dominio/evidencia-de-pago.repository';
import { validarImagenDeEvidencia } from '../dominio/imagen-de-evidencia';

const MINUTOS_DE_VIGENCIA = 30;

/** Valida la captura del comprobante, rechaza capturas recicladas y la sube cifrada a S3. */
export class SubirEvidenciaUseCase {
  constructor(
    private readonly repo: EvidenciasDePagoRepository,
    private readonly almacen: AlmacenDeEvidencias,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(subidaPorId: number, imagenBase64: string) {
    let imagen;
    try {
      imagen = validarImagenDeEvidencia(imagenBase64);
    } catch (error) {
      if (error instanceof ValorInvalidoError) {
        throw new ReglaInvalidaError({ imagenBase64: error.message });
      }
      throw error;
    }
    if (await this.repo.existeAsociadaConSha256(imagen.sha256)) {
      const mensaje =
        'Esta captura ya fue usada en otro cobro. Sube la captura del pago actual.';
      throw new ConflictoError(mensaje, { imagenBase64: mensaje });
    }
    const ahora = this.reloj.ahora();
    const [anio, mes] = fechaEnLima(ahora).split('-');
    const claveS3 = `evidencias/${anio}/${mes}/${randomUUID()}.enc`;
    await this.almacen.guardar(claveS3, imagen.bytes);
    const { id } = await this.repo.crearPendiente({
      subidaPorId,
      claveS3,
      mime: imagen.mime,
      tamanoBytes: imagen.tamanoBytes,
      archivoSha256: imagen.sha256,
      expiraEn: new Date(ahora.getTime() + MINUTOS_DE_VIGENCIA * 60_000),
    });
    return {
      id,
      sha256: imagen.sha256,
      mime: imagen.mime,
      tamanoBytes: imagen.tamanoBytes,
    };
  }
}
