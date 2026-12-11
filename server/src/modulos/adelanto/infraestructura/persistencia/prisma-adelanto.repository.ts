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
import type {
  AdelantoRepository,
  DecidirAdelanto,
  VersionDelAdelanto,
} from '../../dominio/adelanto.repository';
import { PorcentajeDeAdelanto } from '../../dominio/porcentaje-de-adelanto.value-object';

const CON_QUIEN_LO_GUARDO = {
  guardadoPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.AdelantoMinimoInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.AdelantoMinimoOrderByWithRelationInput;

type FilaDelAdelanto = Prisma.AdelantoMinimoGetPayload<{
  include: typeof CON_QUIEN_LO_GUARDO;
}>;

const LIMITE_DEL_HISTORIAL = 20;

/** Versiones del adelanto mínimo sobre PostgreSQL. Solo se agregan; nunca se editan. */
@Injectable()
export class PrismaAdelantoRepository implements AdelantoRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(): Promise<VersionDelAdelanto | undefined> {
    const fila = await this.prisma.adelantoMinimo.findFirst({
      orderBy: LA_ULTIMA_PRIMERO,
      include: CON_QUIEN_LO_GUARDO,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  async historial(): Promise<VersionDelAdelanto[]> {
    const filas = await this.prisma.adelantoMinimo.findMany({
      orderBy: LA_ULTIMA_PRIMERO,
      include: CON_QUIEN_LO_GUARDO,
      take: LIMITE_DEL_HISTORIAL,
    });
    return filas.map((fila) => this.aVersion(fila));
  }

  async guardarSegun(
    decidir: DecidirAdelanto,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelAdelanto | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'adelanto_minimo',
        ultima: (tx) =>
          tx.adelantoMinimo.findFirst({
            orderBy: LA_ULTIMA_PRIMERO,
            include: CON_QUIEN_LO_GUARDO,
          }),
        agregar: (tx, porcentaje: PorcentajeDeAdelanto) =>
          tx.adelantoMinimo.create({
            data: {
              porcentaje: porcentaje.valor,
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

  private aVersion(fila: FilaDelAdelanto): VersionDelAdelanto {
    return {
      id: fila.id,
      porcentaje: PorcentajeDeAdelanto.restaurar(fila.porcentaje),
      guardadoEn: fila.guardadoEn,
      guardadoPor: nombreDelAutor(this.cifrador, fila.guardadoPor),
    };
  }
}
