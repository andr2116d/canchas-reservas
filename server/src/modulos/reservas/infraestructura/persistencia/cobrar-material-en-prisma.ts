import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  type CargoDeMaterial,
  type SolicitudDeCobroDeMaterial,
  validarCobroDeMaterial,
} from '../../aplicacion/cobrar-material';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';
import { registrarPagoPresencialEn } from './registrar-pago-presencial';

/** La reserva bloqueada y su cargo de material, si lo tiene. */
async function leerCargo(tx: Prisma.TransactionClient, codigo: string) {
  await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
  const reserva = await tx.reserva.findUnique({
    where: { codigo },
    select: {
      id: true,
      titular: { select: { numeroDocumentoCifrado: true } },
      devolucionDeMaterial: true,
    },
  });
  if (!reserva) throw new ReservaNoEncontradaError();
  const fila = reserva.devolucionDeMaterial;
  const cargo = fila && {
    total: fila.total.toFixed(2),
    estadoDelCargo: fila.estadoDelCargo,
    decisionDelCargo: fila.decisionDelCargo,
  };
  return {
    reservaId: reserva.id,
    titularTieneDocumento: reserva.titular.numeroDocumentoCifrado !== null,
    cargo,
  };
}

export async function cobrarMaterialEnPrisma(
  prisma: PrismaService,
  cifrador: Cifrador,
  { codigo, recepcionistaId, ocurridoEn, datos }: SolicitudDeCobroDeMaterial,
): Promise<{ cargo: CargoDeMaterial; pagoId: number }> {
  let numeroOperacion: string | null = null;
  try {
    return await prisma.$transaction(async (tx) => {
      const { reservaId, titularTieneDocumento, cargo } = await leerCargo(
        tx,
        codigo,
      );
      const cobro = validarCobroDeMaterial(cargo, datos);
      numeroOperacion = cobro.numeroOperacion;
      const pago = await registrarPagoPresencialEn(tx, cifrador, {
        reservaId,
        titularTieneDocumento,
        concepto: 'MATERIAL',
        cobro,
        registradoPorId: recepcionistaId,
        registradoEn: ocurridoEn,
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
        pagoId: pago.pagoId,
        cargo: {
          total: cobro.monto.enSoles(),
          estadoDelCargo: 'COBRADO',
          decisionDelCargo: 'ACEPTADO',
        },
      };
    });
  } catch (error) {
    return rechazarOperacionRepetida(prisma, error, numeroOperacion);
  }
}
