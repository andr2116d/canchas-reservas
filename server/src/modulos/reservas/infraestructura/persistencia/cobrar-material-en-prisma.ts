import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  type CargoDeMaterial,
  type SolicitudDeCobroDeMaterial,
  validarCobroDeMaterial,
} from '../../aplicacion/cobrar-material';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';

/** La reserva bloqueada y su cargo de material, si lo tiene. */
async function leerCargo(tx: Prisma.TransactionClient, codigo: string) {
  await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
  const reserva = await tx.reserva.findUnique({
    where: { codigo },
    select: { id: true, devolucionDeMaterial: true },
  });
  if (!reserva) throw new ReservaNoEncontradaError();
  const fila = reserva.devolucionDeMaterial;
  const cargo = fila && {
    total: fila.total.toFixed(2),
    estadoDelCargo: fila.estadoDelCargo,
    decisionDelCargo: fila.decisionDelCargo,
  };
  return { reservaId: reserva.id, cargo };
}

export async function cobrarMaterialEnPrisma(
  prisma: PrismaService,
  { codigo, recepcionistaId, ocurridoEn, datos }: SolicitudDeCobroDeMaterial,
): Promise<CargoDeMaterial> {
  let numeroOperacion: string | null = null;
  try {
    return await prisma.$transaction(async (tx) => {
      const { reservaId, cargo } = await leerCargo(tx, codigo);
      const cobro = validarCobroDeMaterial(cargo, datos);
      numeroOperacion = cobro.numeroOperacion;
      await tx.pago.create({
        data: {
          reservaId,
          concepto: 'MATERIAL',
          monto: cobro.monto.enSoles(),
          redondeo: cobro.redondeo.enSoles(),
          metodo: cobro.metodo,
          numeroOperacion,
          registradoPorId: recepcionistaId,
          registradoEn: ocurridoEn,
        },
      });
      await tx.devolucionDeMaterial.update({
        where: {
          reservaId,
          estadoDelCargo: 'PENDIENTE',
          decisionDelCargo: 'ACEPTADO',
        },
        data: { estadoDelCargo: 'COBRADO' },
      });
      return {
        total: cobro.monto.enSoles(),
        estadoDelCargo: 'COBRADO',
        decisionDelCargo: 'ACEPTADO',
      };
    });
  } catch (error) {
    return rechazarOperacionRepetida(prisma, error, numeroOperacion);
  }
}
