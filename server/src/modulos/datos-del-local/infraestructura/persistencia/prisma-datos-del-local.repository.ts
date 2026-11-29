import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type { DatosDelLocal } from '../../dominio/datos-del-local';
import type {
  DatosDelLocalRepository,
  VersionDelLocal,
} from '../../dominio/datos-del-local.repository';
import { cifrarDatos, descifrarDatos } from './datos-del-local.mapper';

const CON_QUIEN_LO_GUARDO = {
  guardadoPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.DatosDelLocalInclude;

// El más reciente primero; el id desempata dos guardados en el mismo milisegundo.
const MAS_RECIENTE_PRIMERO = [
  { guardadoEn: 'desc' },
  { id: 'desc' },
] as const satisfies Prisma.DatosDelLocalOrderByWithRelationInput[];

type FilaDelLocal = Prisma.DatosDelLocalGetPayload<{
  include: typeof CON_QUIEN_LO_GUARDO;
}>;

/** Versiones de los datos del local sobre PostgreSQL, cifradas columna por columna. Solo se agregan. */
@Injectable()
export class PrismaDatosDelLocalRepository implements DatosDelLocalRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(): Promise<VersionDelLocal | undefined> {
    const fila = await this.prisma.datosDelLocal.findFirst({
      orderBy: [...MAS_RECIENTE_PRIMERO],
      include: CON_QUIEN_LO_GUARDO,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  async version(id: number): Promise<VersionDelLocal | undefined> {
    const fila = await this.prisma.datosDelLocal.findUnique({
      where: { id },
      include: CON_QUIEN_LO_GUARDO,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  guardarSiCambia(
    datos: DatosDelLocal,
    guardadoPorId: number,
    guardadoEn: Date,
  ): Promise<{ cambio: boolean; version: VersionDelLocal }> {
    return this.prisma.$transaction(async (tx) => {
      // Un guardado a la vez: dos iguales al mismo tiempo no se duplican.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('datos_del_local'))::text`;
      const fila = await tx.datosDelLocal.findFirst({
        orderBy: [...MAS_RECIENTE_PRIMERO],
        include: CON_QUIEN_LO_GUARDO,
      });
      const actual = fila ? this.aVersion(fila) : undefined;
      const camposCambiados = datos.camposQueCambian(actual?.datos);
      if (actual && camposCambiados.length === 0)
        return { cambio: false, version: actual };
      const creada = await tx.datosDelLocal.create({
        data: {
          ...cifrarDatos(this.cifrador, datos),
          camposCambiados,
          guardadoPorId,
          guardadoEn,
        },
        include: CON_QUIEN_LO_GUARDO,
      });
      return { cambio: true, version: this.aVersion(creada) };
    });
  }

  private aVersion(fila: FilaDelLocal): VersionDelLocal {
    return {
      id: fila.id,
      datos: descifrarDatos(this.cifrador, fila),
      guardadoEn: fila.guardadoEn,
      guardadoPor: nombreDelAutor(this.cifrador, fila.guardadoPor),
    };
  }
}
