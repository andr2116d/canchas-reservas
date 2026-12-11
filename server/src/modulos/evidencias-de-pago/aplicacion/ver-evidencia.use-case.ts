import type { AlmacenDeEvidencias } from '../../../compartido/aplicacion/almacen-de-evidencias.port';
import { NoEncontradoError } from '../../../compartido/dominio/dominio.error';
import type { EvidenciasDePagoRepository } from '../dominio/evidencia-de-pago.repository';
import type { MimeDeEvidencia } from '../dominio/imagen-de-evidencia';

const EXTENSION: Record<MimeDeEvidencia, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface ArchivoDeEvidencia {
  contenido: Buffer;
  mime: MimeDeEvidencia;
  nombre: string;
}

/** Recupera y descifra desde S3 la captura asociada a un cobro presencial con billetera. */
export class VerEvidenciaUseCase {
  constructor(
    private readonly repo: EvidenciasDePagoRepository,
    private readonly almacen: AlmacenDeEvidencias,
  ) {}

  async dePago(pagoId: number): Promise<ArchivoDeEvidencia> {
    const evidencia = await this.repo.buscarPorPago(pagoId);
    if (!evidencia) {
      throw new NoEncontradoError('Este cobro no tiene captura registrada.');
    }
    const contenido = await this.almacen.leer(evidencia.claveS3);
    if (!contenido) {
      throw new NoEncontradoError('No se encontró la captura del cobro.');
    }
    return {
      contenido,
      mime: evidencia.mime,
      nombre: `evidencia-pago-${pagoId}.${EXTENSION[evidencia.mime]}`,
    };
  }
}
