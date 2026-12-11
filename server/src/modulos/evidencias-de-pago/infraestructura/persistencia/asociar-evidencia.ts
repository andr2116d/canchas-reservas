import { ReglaInvalidaError } from '../../../../compartido/dominio/dominio.error';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import type { Prisma } from '../../../../generated/prisma/client';

/**
 * Bloquea la evidencia pendiente, verifica que pertenezca al personal y no haya vencido ni sido
 * usada, y la vincula de forma inmutable al pago dentro de la misma transacción.
 */
export async function asociarEvidenciaAlPago(
  tx: Prisma.TransactionClient,
  datos: {
    evidenciaId: number;
    pagoId: number;
    personalId: number;
    ahora: Date;
  },
): Promise<void> {
  const filas = await tx.$queryRaw<
    {
      id: number;
      subida_por_id: number;
      pago_id: number | null;
      expira_en: Date;
      archivo_sha256: string;
    }[]
  >`SELECT id, subida_por_id, pago_id, expira_en, archivo_sha256
    FROM evidencia_de_pago WHERE id = ${datos.evidenciaId} FOR UPDATE`;
  const evidencia = filas[0];
  if (!evidencia || evidencia.subida_por_id !== datos.personalId) {
    throw new ReglaInvalidaError({
      evidenciaId: 'Sube nuevamente la captura del comprobante de pago.',
    });
  }
  if (evidencia.pago_id !== null) {
    throw new ReglaInvalidaError({
      evidenciaId: 'Esta captura ya fue asociada a otro cobro.',
    });
  }
  if (evidencia.expira_en <= datos.ahora) {
    throw new ReglaInvalidaError({
      evidenciaId: 'La captura subió hace demasiado tiempo. Vuelve a subirla.',
    });
  }
  try {
    await tx.evidenciaDePago.update({
      where: { id: datos.evidenciaId },
      data: { pagoId: datos.pagoId, asociadaEn: datos.ahora },
    });
  } catch (error) {
    if (indiceUnicoViolado(error) === 'evidencia_de_pago_sha256_asociada_key') {
      throw new ReglaInvalidaError({
        evidenciaId:
          'Esta captura ya fue usada en otro cobro. Sube la captura del pago actual.',
      });
    }
    throw error;
  }
}
