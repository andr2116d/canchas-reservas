import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';

/**
 * El detalle por turno de una cancelación de un solo turno guardada directo en la base: la base lo
 * exige al cerrar la transacción. Lo retenido sale de lo pagado de su adelanto.
 */
export async function detalleDeUnTurno(
  prisma: PrismaService,
  reservaId: number,
  { anticipo, retenido = '0.00' }: { anticipo: string; retenido?: string },
) {
  const turno = await prisma.turnoDeReserva.findFirstOrThrow({
    where: { reservaId },
  });
  const devuelto = (Number(anticipo) - Number(retenido)).toFixed(2);
  return {
    create: [
      {
        turnoDeReservaId: turno.id,
        minutosDeAnticipacion: 0,
        desdeHoras: 0,
        porcentaje: Number(retenido) === 0 ? 100 : 0,
        anticipo,
        devuelto,
        retenido,
      },
    ],
  };
}
