import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';
import type {
  DevolucionSinNota,
  OrigenDeDevolucionPresencial,
} from '../../aplicacion/comprobantes.port';
import {
  adquirenteDeLaFila,
  COLUMNAS_DEL_ADQUIRENTE,
} from './comprobante-cifrado';

interface EntregaPendiente {
  tipo: 'cancelacion' | 'recorte' | 'ausencia';
  id: number;
  reserva_id: number;
  por_acreditar: Prisma.Decimal;
}

const NOTAS_DEL_ORIGINAL = {
  total: true,
  devolucionEntregadaId: true,
  devolucionDeRecorteId: true,
  devolucionDeAusenciaId: true,
} as const;

const SUSTENTO_DE_ENTREGA: Record<EntregaPendiente['tipo'], string> = {
  cancelacion: 'Devolución en recepción',
  recorte: 'Devolución por recorte de turnos en recepción',
  ausencia: 'Devolución de excedente por ausencia en recepción',
};

function esDeLaEntrega(
  nota: {
    devolucionEntregadaId: number | null;
    devolucionDeRecorteId: number | null;
    devolucionDeAusenciaId: number | null;
  },
  entrega: EntregaPendiente,
) {
  if (entrega.tipo === 'cancelacion')
    return nota.devolucionEntregadaId === entrega.id;
  if (entrega.tipo === 'recorte')
    return nota.devolucionDeRecorteId === entrega.id;
  return nota.devolucionDeAusenciaId === entrega.id;
}

function desdeCobrosDeTurno(reservaId: number): Prisma.ComprobanteWhereInput {
  return {
    reservaId,
    OR: [
      { intentoDePagoId: { not: null } },
      { pago: { concepto: { in: ['ADELANTO', 'SALDO'] } } },
    ],
  };
}

function candidatosPorReserva(prisma: PrismaService, reservaId: number) {
  return prisma.comprobante.findMany({
    where: desdeCobrosDeTurno(reservaId),
    select: {
      id: true,
      tipo: true,
      serie: true,
      numero: true,
      total: true,
      descripcion: true,
      datosDelLocalId: true,
      ...COLUMNAS_DEL_ADQUIRENTE,
      notas: { select: NOTAS_DEL_ORIGINAL },
      intentoDePago: {
        select: {
          devoluciones: {
            where: { notaDeCredito: { is: null } },
            select: { monto: true },
          },
        },
      },
    },
    orderBy: { id: 'desc' },
  });
}

async function comprobanteAcreditable(
  prisma: PrismaService,
  cifrador: Cifrador,
  entrega: EntregaPendiente,
): Promise<DevolucionSinNota | null> {
  const candidatos = await candidatosPorReserva(prisma, entrega.reserva_id);
  for (const { notas, intentoDePago, ...original } of candidatos) {
    if (
      original.tipo === 'NOTA_DE_CREDITO' ||
      notas.some((nota) => esDeLaEntrega(nota, entrega))
    )
      continue;
    const yaAcreditado = notas.reduce(
      (suma, nota) => suma + aMonto(nota.total).centimos,
      0,
    );
    const reservado =
      intentoDePago?.devoluciones.reduce(
        (suma, devolucion) => suma + aMonto(devolucion.monto).centimos,
        0,
      ) ?? 0;
    const total = aMonto(original.total);
    const centimos = Math.min(
      total.centimos - yaAcreditado - reservado,
      aMonto(entrega.por_acreditar).centimos,
    );
    if (centimos <= 0) continue;
    return {
      devolucionId: null,
      devolucionEntregadaId: entrega.tipo === 'cancelacion' ? entrega.id : null,
      devolucionDeRecorteId: entrega.tipo === 'recorte' ? entrega.id : null,
      devolucionDeAusenciaId: entrega.tipo === 'ausencia' ? entrega.id : null,
      sustento: SUSTENTO_DE_ENTREGA[entrega.tipo],
      reservaId: entrega.reserva_id,
      monto: Monto.desdeCentimos(centimos),
      modifica: {
        ...original,
        tipo: original.tipo,
        total,
        adquirente: adquirenteDeLaFila(cifrador, original),
      },
    };
  }
  return null;
}

function devolucionesPendientes(origen?: OrigenDeDevolucionPresencial) {
  const cancelaciones =
    !origen || origen.entregadaId !== undefined
      ? Prisma.sql`SELECT 'cancelacion' AS tipo, d.id, d.reserva_id,
        d.monto - COALESCE((SELECT SUM(n.total) FROM comprobante n WHERE n.devolucion_entregada_id = d.id), 0) AS por_acreditar
        FROM devolucion_entregada d
        WHERE ${origen ? Prisma.sql`d.id = ${origen.entregadaId}` : Prisma.sql`TRUE`}`
      : Prisma.empty;
  const recortes =
    !origen || origen.recorteId !== undefined
      ? Prisma.sql`SELECT 'recorte' AS tipo, d.id, r.reserva_id,
        d.monto - COALESCE((SELECT SUM(n.total) FROM comprobante n WHERE n.devolucion_de_recorte_id = d.id), 0) AS por_acreditar
        FROM devolucion_de_recorte d JOIN recorte_de_reserva r ON r.id = d.recorte_id
        WHERE ${origen ? Prisma.sql`d.id = ${origen.recorteId}` : Prisma.sql`TRUE`}`
      : Prisma.empty;
  const ausencias =
    !origen || origen.ausenciaId !== undefined
      ? Prisma.sql`SELECT 'ausencia' AS tipo, d.id, a.reserva_id,
        d.monto - COALESCE((SELECT SUM(n.total) FROM comprobante n WHERE n.devolucion_de_ausencia_id = d.id), 0) AS por_acreditar
        FROM devolucion_de_ausencia d JOIN ausencia_de_reserva a ON a.id = d.ausencia_id
        WHERE ${origen ? Prisma.sql`d.id = ${origen.ausenciaId}` : Prisma.sql`TRUE`}`
      : Prisma.empty;
  return Prisma.join(
    [cancelaciones, recortes, ausencias].filter(
      (consulta) => consulta !== Prisma.empty,
    ),
    ' UNION ALL ',
  );
}

/** Devuelve la próxima nota de cada entrega que todavía tiene importe por acreditar. */
export async function devolucionesPresencialesSinNota(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
  origen?: OrigenDeDevolucionPresencial,
): Promise<DevolucionSinNota[]> {
  if (limite <= 0 || (origen && !origen.entregadaId && !origen.recorteId))
    return [];
  const notas: DevolucionSinNota[] = [];
  let desplazamiento = 0;
  while (notas.length < limite) {
    const entregas = await prisma.$queryRaw<EntregaPendiente[]>`
      SELECT tipo, id, reserva_id, por_acreditar FROM (${devolucionesPendientes(origen)}) AS entregas
      WHERE por_acreditar > 0 ORDER BY tipo, id LIMIT ${limite} OFFSET ${desplazamiento}`;
    for (const entrega of entregas) {
      const nota = await comprobanteAcreditable(prisma, cifrador, entrega);
      if (nota) notas.push(nota);
      if (notas.length === limite) break;
    }
    if (entregas.length < limite) break;
    desplazamiento += entregas.length;
  }
  return notas;
}
