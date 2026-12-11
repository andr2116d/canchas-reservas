import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  EvidenciaGuardada,
  EvidenciaPendienteNueva,
  EvidenciasDePagoRepository,
} from '../../dominio/evidencia-de-pago.repository';
import type { MimeDeEvidencia } from '../../dominio/imagen-de-evidencia';

@Injectable()
export class PrismaEvidenciaDePagoRepository implements EvidenciasDePagoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async existeAsociadaConSha256(sha256: string): Promise<boolean> {
    const fila = await this.prisma.evidenciaDePago.findFirst({
      where: { archivoSha256: sha256, pagoId: { not: null } },
      select: { id: true },
    });
    return fila !== null;
  }

  async crearPendiente(datos: EvidenciaPendienteNueva): Promise<{ id: number }> {
    return this.prisma.evidenciaDePago.create({
      data: datos,
      select: { id: true },
    });
  }

  async buscarPorPago(pagoId: number): Promise<EvidenciaGuardada | null> {
    const fila = await this.prisma.evidenciaDePago.findUnique({
      where: { pagoId },
      select: { id: true, claveS3: true, mime: true },
    });
    if (!fila) return null;
    return {
      id: fila.id,
      claveS3: fila.claveS3,
      mime: fila.mime as MimeDeEvidencia,
    };
  }
}
