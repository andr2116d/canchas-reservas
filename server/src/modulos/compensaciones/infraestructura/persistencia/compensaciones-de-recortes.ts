import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import {
  metodoDelLocal,
  type Cobro,
} from '../../../../compartido/dominio/cobro';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import {
  clienteDescifrado,
  COLUMNAS_DEL_CLIENTE,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type { CompensacionPorAtender } from '../../dominio/atencion-de-compensacion';
import { CompensacionNoEncontradaError } from '../../dominio/compensacion-no-encontrada.error';
import type {
  CompensacionAtendida,
  CompensacionEnLista,
} from '../../dominio/registro-de-compensaciones.repository';

const TOPE_DE_PENDIENTES = 500;
const OPERACION_REPETIDA =
  'El número de operación ya se usó en otra devolución.';

const CAMPOS_LISTA = {
  id: true,
  recortadaEn: true,
  devolucionEnDinero: true,
  devoluciones: { select: { monto: true } },
  reserva: {
    select: {
      codigo: true,
      inicio: true,
      fin: true,
      cancha: { select: { nombre: true } },
      titular: { select: COLUMNAS_DEL_CLIENTE },
      pagos: {
        select: { metodo: true },
        orderBy: { registradoEn: 'desc' },
        take: 1,
      },
    },
  },
} satisfies Prisma.RecorteDeReservaSelect;

const sumar = (filas: { monto: Prisma.Decimal }[]) =>
  Monto.desdeCentimos(
    filas.reduce((suma, { monto }) => suma + aMonto(monto).centimos, 0),
  );

export async function recortesPendientes(
  prisma: PrismaService,
  cifrador: Cifrador,
): Promise<CompensacionEnLista[]> {
  const filas = await prisma.recorteDeReserva.findMany({
    where: { devolucionEnDinero: { gt: 0 } },
    select: CAMPOS_LISTA,
    orderBy: [{ recortadaEn: 'asc' }, { id: 'asc' }],
    take: TOPE_DE_PENDIENTES,
  });
  return filas.flatMap((fila) => {
    const importe = aMonto(fila.devolucionEnDinero);
    const entregado = sumar(fila.devoluciones);
    if (entregado.centimos >= importe.centimos) return [];
    return [
      {
        recorteId: fila.id,
        forma: 'DINERO' as const,
        importe,
        entregado,
        creditoHabilitado: false,
        codigo: fila.reserva.codigo,
        cliente: clienteDescifrado(cifrador, fila.reserva.titular),
        cancha: fila.reserva.cancha.nombre,
        inicio: fila.reserva.inicio,
        fin: fila.reserva.fin,
        motivo: 'A_PEDIDO_DEL_CLIENTE' as const,
        canceladaEn: fila.recortadaEn,
        metodoDelPago: fila.reserva.pagos[0]
          ? metodoDelLocal(fila.reserva.pagos[0].metodo)
          : null,
      },
    ];
  });
}

async function bloquearRecorte(tx: Prisma.TransactionClient, recorteId: number) {
  await tx.$queryRaw`SELECT id FROM recorte_de_reserva WHERE id = ${recorteId} FOR UPDATE`;
  const fila = await tx.recorteDeReserva.findUnique({
    where: { id: recorteId },
    select: {
      id: true,
      devolucionEnDinero: true,
      devoluciones: { select: { monto: true } },
      reserva: { select: { codigo: true, titularId: true } },
    },
  });
  if (!fila || fila.devolucionEnDinero.isZero())
    throw new CompensacionNoEncontradaError();
  return fila;
}

export async function entregarDevolucionDeRecorte(
  prisma: PrismaService,
  recorteId: number,
  { personalId, en }: { personalId: number; en: Date },
  decidir: (compensacion: CompensacionPorAtender) => Cobro,
): Promise<{ atendida: CompensacionAtendida & { codigo: string }; devolucionId: number }> {
  try {
    return await prisma.$transaction(async (tx) => {
      const fila = await bloquearRecorte(tx, recorteId);
      const compensacion: CompensacionPorAtender = {
        forma: 'DINERO',
        importe: aMonto(fila.devolucionEnDinero),
        entregado: sumar(fila.devoluciones),
        creditoHabilitado: false,
      };
      const entrega = decidir(compensacion);
      const creada = await tx.devolucionDeRecorte.create({
        data: {
          recorteId: fila.id,
          monto: entrega.monto.enSoles(),
          redondeo: entrega.redondeo.enSoles(),
          metodo: entrega.metodo,
          numeroOperacion: entrega.numeroOperacion,
          entregadaPorId: personalId,
          entregadaEn: en,
        },
        select: { id: true },
      });
      return {
        devolucionId: creada.id,
        atendida: {
          codigo: fila.reserva.codigo,
          titularId: fila.reserva.titularId,
          importe: compensacion.importe,
          entregado: Monto.desdeCentimos(
            compensacion.entregado.centimos + entrega.monto.centimos,
          ),
        },
      };
    });
  } catch (error) {
    if (
      indiceUnicoViolado(error) === 'devolucion_de_recorte_numero_operacion_key'
    )
      throw new ConflictoError(OPERACION_REPETIDA, {
        numeroOperacion: OPERACION_REPETIDA,
      });
    throw error;
  }
}
