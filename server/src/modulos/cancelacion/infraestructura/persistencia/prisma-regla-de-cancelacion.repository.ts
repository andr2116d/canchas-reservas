import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { guardarSegunLaVigente } from '../../../../compartido/infraestructura/prisma/guardar-segun-la-vigente';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import { ReglaDeCancelacion } from '../../dominio/regla-de-cancelacion';
import type {
  DecidirRegla,
  ReglaDeCancelacionRepository,
  VersionDeLaRegla,
} from '../../dominio/regla-de-cancelacion.repository';

const COMPLETA = {
  rangos: true,
  guardadaPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.ReglaDeCancelacionInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.ReglaDeCancelacionOrderByWithRelationInput;

type FilaDeLaRegla = Prisma.ReglaDeCancelacionGetPayload<{
  include: typeof COMPLETA;
}>;

const LIMITE_DEL_HISTORIAL = 20;

/** Versiones de la regla de cancelación sobre PostgreSQL. Solo se agregan; nunca se editan. */
@Injectable()
export class PrismaReglaDeCancelacionRepository implements ReglaDeCancelacionRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(): Promise<VersionDeLaRegla | undefined> {
    const fila = await this.prisma.reglaDeCancelacion.findFirst({
      orderBy: LA_ULTIMA_PRIMERO,
      include: COMPLETA,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  async historial(): Promise<VersionDeLaRegla[]> {
    const filas = await this.prisma.reglaDeCancelacion.findMany({
      orderBy: LA_ULTIMA_PRIMERO,
      include: COMPLETA,
      take: LIMITE_DEL_HISTORIAL,
    });
    return filas.map((fila) => this.aVersion(fila));
  }

  async guardarSegun(
    decidir: DecidirRegla,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDeLaRegla | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'regla_de_cancelacion',
        ultima: (tx) =>
          tx.reglaDeCancelacion.findFirst({
            orderBy: LA_ULTIMA_PRIMERO,
            include: COMPLETA,
          }),
        agregar: (tx, regla: ReglaDeCancelacion) =>
          tx.reglaDeCancelacion.create({
            data: {
              guardadaPorId: autor.id,
              guardadaEn: autor.en,
              rangos: { create: [...regla.rangos] },
            },
            include: COMPLETA,
          }),
      },
      (fila) => decidir(fila && this.aVersion(fila)),
    );
    return { cambio, vigente: vigente && this.aVersion(vigente) };
  }

  private aVersion(fila: FilaDeLaRegla): VersionDeLaRegla {
    return {
      id: fila.id,
      regla: ReglaDeCancelacion.restaurar(
        fila.rangos.map(({ desdeHoras, porcentaje, ofreceCredito }) => ({
          desdeHoras,
          porcentaje,
          ofreceCredito,
        })),
      ),
      guardadaEn: fila.guardadaEn,
      guardadaPor: nombreDelAutor(this.cifrador, fila.guardadaPor),
    };
  }
}
