import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  ComprobanteModificado,
  DevolucionSinNota,
  OrigenDeDevolucionPresencial,
} from '../../aplicacion/comprobantes.port';
import {
  adquirenteDeLaFila,
  COLUMNAS_DEL_ADQUIRENTE,
} from './comprobante-cifrado';

async function comprobanteAcreditable(
  prisma: PrismaService,
  cifrador: Cifrador,
  reservaId: number,
  solicitado: Monto,
): Promise<{ modifica: ComprobanteModificado; monto: Monto } | null> {
  const candidatos = await prisma.comprobante.findMany({
    where: { reservaId, tipo: { in: ['BOLETA', 'FACTURA'] } },
    select: {
      id: true,
      tipo: true,
      serie: true,
      numero: true,
      total: true,
      descripcion: true,
      ...COLUMNAS_DEL_ADQUIRENTE,
      notas: { select: { total: true } },
    },
    orderBy: { id: 'desc' },
  });
  const conSaldo = candidatos
    .map((c) => {
      const usado = c.notas.reduce((s, n) => s + aMonto(n.total).centimos, 0);
      return { c, disponible: aMonto(c.total).centimos - usado };
    })
    .filter((item) => item.disponible > 0);
  if (!conSaldo.length) return null;
  const elegido =
    conSaldo.find((item) => item.disponible >= solicitado.centimos) ??
    conSaldo.reduce((mayor, actual) =>
      actual.disponible > mayor.disponible ? actual : mayor,
    );
  const { c } = elegido;
  if (c.tipo === 'NOTA_DE_CREDITO') return null;
  return {
    monto: Monto.desdeCentimos(Math.min(solicitado.centimos, elegido.disponible)),
    modifica: {
      id: c.id,
      tipo: c.tipo,
      serie: c.serie,
      numero: c.numero,
      total: aMonto(c.total),
      adquirente: adquirenteDeLaFila(cifrador, c),
      descripcion: c.descripcion,
    },
  };
}

async function entregadasSinNota(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
  entregadaId?: number,
): Promise<DevolucionSinNota[]> {
  const entregadas = await prisma.devolucionEntregada.findMany({
    where: {
      ...(entregadaId !== undefined ? { id: entregadaId } : {}),
      notaDeCredito: { is: null },
      monto: { gt: 0 },
    },
    select: { id: true, reservaId: true, monto: true },
    orderBy: { id: 'asc' },
    take: limite,
  });
  const notas: DevolucionSinNota[] = [];
  for (const fila of entregadas) {
    const base = await comprobanteAcreditable(
      prisma,
      cifrador,
      fila.reservaId,
      aMonto(fila.monto),
    );
    if (!base) continue;
    notas.push({
      devolucionId: null,
      devolucionEntregadaId: fila.id,
      sustento: 'Devolución en recepción',
      reservaId: fila.reservaId,
      monto: base.monto,
      modifica: base.modifica,
    });
  }
  return notas;
}

async function recortesSinNota(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
  recorteId?: number,
): Promise<DevolucionSinNota[]> {
  const recortes = await prisma.devolucionDeRecorte.findMany({
    where: {
      ...(recorteId !== undefined ? { id: recorteId } : {}),
      notaDeCredito: { is: null },
      monto: { gt: 0 },
    },
    select: { id: true, monto: true, recorte: { select: { reservaId: true } } },
    orderBy: { id: 'asc' },
    take: limite,
  });
  const notas: DevolucionSinNota[] = [];
  for (const fila of recortes) {
    const base = await comprobanteAcreditable(
      prisma,
      cifrador,
      fila.recorte.reservaId,
      aMonto(fila.monto),
    );
    if (!base) continue;
    notas.push({
      devolucionId: null,
      devolucionDeRecorteId: fila.id,
      sustento: 'Devolución por recorte de turnos en recepción',
      reservaId: fila.recorte.reservaId,
      monto: base.monto,
      modifica: base.modifica,
    });
  }
  return notas;
}

/** Devoluciones presenciales (por cancelación o recorte) que aún no tienen nota de crédito. */
export async function devolucionesPresencialesSinNota(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
  origen?: OrigenDeDevolucionPresencial,
): Promise<DevolucionSinNota[]> {
  if (limite <= 0) return [];
  const entregadas =
    !origen || origen.entregadaId !== undefined
      ? await entregadasSinNota(prisma, cifrador, limite, origen?.entregadaId)
      : [];
  const restante = limite - entregadas.length;
  const recortes =
    restante > 0 && (!origen || origen.recorteId !== undefined)
      ? await recortesSinNota(prisma, cifrador, restante, origen?.recorteId)
      : [];
  return [...entregadas, ...recortes];
}
