import type { Prisma } from '../../../generated/prisma/client';
import type { PrismaService } from './prisma.service';

type Transaccion = Prisma.TransactionClient;

/** Una tabla de versiones que solo se agregan: cómo leer la última y cómo agregar otra. */
export interface TablaDeVersiones<Fila, Valor> {
  /** Nombre del candado que pone en fila los guardados de esta regla. */
  candado: string;
  ultima(tx: Transaccion): Promise<Fila | null>;
  agregar(tx: Transaccion, valor: Valor): Promise<Fila>;
}

/**
 * Un guardado a la vez: con el candado tomado lee la versión vigente, decide y, si hay qué
 * guardar, agrega la nueva, todo en una transacción. Devuelve si cambió y la fila que rige.
 */
export function guardarSegunLaVigente<Fila, Valor>(
  prisma: PrismaService,
  tabla: TablaDeVersiones<Fila, Valor>,
  decidir: (actual: Fila | undefined) => Valor | undefined,
): Promise<{ cambio: boolean; vigente: Fila | undefined }> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${tabla.candado}))::text`;
    const actual = (await tabla.ultima(tx)) ?? undefined;
    const valor = decidir(actual);
    if (valor === undefined) return { cambio: false, vigente: actual };
    return { cambio: true, vigente: await tabla.agregar(tx, valor) };
  });
}
