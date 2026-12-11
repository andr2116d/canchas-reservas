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
import type { VentanaDeLlegada } from '../../dominio/ventana-de-llegada';
import type {
  DecidirVentana,
  VentanasDeLlegada,
} from '../../dominio/ventanas-de-llegada.repository';

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.VentanaDeLlegadaOrderByWithRelationInput;

/** Versiones de la ventana de llegada sobre PostgreSQL. Solo se agregan: la base impide editarlas. */
@Injectable()
export class PrismaVentanasDeLlegadaAdapter implements VentanasDeLlegada {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async historial() {
    const filas = await this.prisma.ventanaDeLlegada.findMany({
      orderBy: LA_ULTIMA_PRIMERO,
      include: { guardadoPor: { select: COLUMNAS_DEL_AUTOR } },
      take: 20,
    });
    return filas.map(
      ({ id, minutosAntes, minutosDespues, guardadoEn, guardadoPor }) => ({
        minutosAntes,
        minutosDespues,
        version: id,
        guardadaEn: guardadoEn,
        guardadaPor: nombreDelAutor(this.cifrador, guardadoPor),
      }),
    );
  }

  async guardarSegun(
    decidir: DecidirVentana,
    autor: { id: number; en: Date },
  ): Promise<boolean> {
    const { cambio } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'ventana_de_llegada',
        ultima: (tx) =>
          tx.ventanaDeLlegada.findFirst({ orderBy: LA_ULTIMA_PRIMERO }),
        agregar: (tx, ventana: VentanaDeLlegada) =>
          tx.ventanaDeLlegada.create({
            data: {
              minutosAntes: ventana.minutosAntes,
              minutosDespues: ventana.minutosDespues,
              guardadoPorId: autor.id,
              guardadoEn: autor.en,
            },
          }),
      },
      (fila) =>
        decidir(
          fila && {
            id: fila.id,
            ventana: {
              minutosAntes: fila.minutosAntes,
              minutosDespues: fila.minutosDespues,
            },
          },
        ),
    );
    return cambio;
  }
}
