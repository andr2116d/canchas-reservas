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
import { MinutosParaPagar } from '../../dominio/minutos-para-pagar.value-object';
import type {
  DecidirPlazo,
  PlazoDePagoRepository,
  VersionDelPlazo,
} from '../../dominio/plazo-de-pago.repository';

const CON_QUIEN_LO_GUARDO = {
  guardadoPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.PlazoDePagoInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.PlazoDePagoOrderByWithRelationInput;

type FilaDelPlazo = Prisma.PlazoDePagoGetPayload<{
  include: typeof CON_QUIEN_LO_GUARDO;
}>;

const LIMITE_DEL_HISTORIAL = 20;

/** Versiones del plazo para pagar sobre PostgreSQL. Solo se agregan; nunca se editan. */
@Injectable()
export class PrismaPlazoDePagoRepository implements PlazoDePagoRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(): Promise<VersionDelPlazo | undefined> {
    const fila = await this.prisma.plazoDePago.findFirst({
      orderBy: LA_ULTIMA_PRIMERO,
      include: CON_QUIEN_LO_GUARDO,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  async historial(): Promise<VersionDelPlazo[]> {
    const filas = await this.prisma.plazoDePago.findMany({
      orderBy: LA_ULTIMA_PRIMERO,
      include: CON_QUIEN_LO_GUARDO,
      take: LIMITE_DEL_HISTORIAL,
    });
    return filas.map((fila) => this.aVersion(fila));
  }

  async guardarSegun(
    decidir: DecidirPlazo,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelPlazo | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'plazo_de_pago',
        ultima: (tx) =>
          tx.plazoDePago.findFirst({
            orderBy: LA_ULTIMA_PRIMERO,
            include: CON_QUIEN_LO_GUARDO,
          }),
        agregar: (tx, minutos: MinutosParaPagar) =>
          tx.plazoDePago.create({
            data: {
              minutos: minutos.valor,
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

  private aVersion(fila: FilaDelPlazo): VersionDelPlazo {
    return {
      id: fila.id,
      minutos: MinutosParaPagar.restaurar(fila.minutos),
      guardadoEn: fila.guardadoEn,
      guardadoPor: nombreDelAutor(this.cifrador, fila.guardadoPor),
    };
  }
}
