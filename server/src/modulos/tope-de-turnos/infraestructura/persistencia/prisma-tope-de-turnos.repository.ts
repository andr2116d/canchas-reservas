import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { guardarSegunLaVigente } from '../../../../compartido/infraestructura/prisma/guardar-segun-la-vigente';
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

  async guardarSegun(
    decidir: DecidirTope,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelTope | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'tope_de_turnos',
        ultima: (tx) => tx.topeDeTurnos.findFirst(LA_ULTIMA),
        agregar: (tx, tope: TopeDeTurnos) =>
          tx.topeDeTurnos.create({
            data: {
              turnos: tope.valor,
              guardadoPorId: autor.id,
              guardadoEn: autor.en,
            },
            include: CON_QUIEN_LO_GUARDO,
          }),
      },
      (fila) => decidir(fila && this.aVersion(fila)),
    );
    return { cambio, vigente: vigente && this.aVersion(vigente) };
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
