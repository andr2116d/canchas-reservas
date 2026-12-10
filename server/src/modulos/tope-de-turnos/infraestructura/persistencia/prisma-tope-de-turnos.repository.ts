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
import { TopeDeTurnos } from '../../dominio/tope-de-turnos.value-object';
import type {
  DecidirTope,
  TopeDeTurnosRepository,
  VersionDelTope,
} from '../../dominio/tope-de-turnos.repository';

const CON_QUIEN_LO_GUARDO = {
  guardadoPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.TopeDeTurnosInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA = {
  orderBy: { id: 'desc' },
  include: CON_QUIEN_LO_GUARDO,
} as const satisfies Prisma.TopeDeTurnosFindFirstArgs;

type FilaDelTope = Prisma.TopeDeTurnosGetPayload<{
  include: typeof CON_QUIEN_LO_GUARDO;
}>;

/** Versiones del tope de turnos sobre PostgreSQL. Solo se agregan: la base impide editarlas. */
@Injectable()
export class PrismaTopeDeTurnosRepository implements TopeDeTurnosRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(): Promise<VersionDelTope | undefined> {
    const fila = await this.prisma.topeDeTurnos.findFirst(LA_ULTIMA);
    return fila ? this.aVersion(fila) : undefined;
  }

  guardarSegun(
    decidir: DecidirTope,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelTope | undefined }> {
    return this.prisma.$transaction(async (tx) => {
      // Un guardado a la vez: dos pedidos simultáneos deciden sobre la misma versión vigente.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('tope_de_turnos'))::text`;
      const fila = await tx.topeDeTurnos.findFirst(LA_ULTIMA);
      const actual = fila ? this.aVersion(fila) : undefined;
      const tope = decidir(actual);
      if (!tope) return { cambio: false, vigente: actual };
      const creada = await tx.topeDeTurnos.create({
        data: {
          turnos: tope.valor,
          guardadoPorId: autor.id,
          guardadoEn: autor.en,
        },
        include: CON_QUIEN_LO_GUARDO,
      });
      return { cambio: true, vigente: this.aVersion(creada) };
    });
  }

  private aVersion(fila: FilaDelTope): VersionDelTope {
    return {
      id: fila.id,
      tope: TopeDeTurnos.restaurar(fila.turnos),
      guardadoEn: fila.guardadoEn,
      guardadoPor: nombreDelAutor(this.cifrador, fila.guardadoPor),
    };
  }
}
