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
import { DuracionDelTurno } from '../../dominio/duracion-del-turno.value-object';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { Tarifa } from '../../dominio/tarifa';
import type {
  DecidirTarifa,
  TarifaRepository,
  VersionDeTarifa,
} from '../../dominio/tarifa.repository';
import type { TipoDeCancha } from '../../../../compartido/dominio/tipo-de-cancha';

const CON_QUIEN_LA_GUARDO = {
  guardadaPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.TarifaDeCanchaInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.TarifaDeCanchaOrderByWithRelationInput;

type FilaDeTarifa = Prisma.TarifaDeCanchaGetPayload<{
  include: typeof CON_QUIEN_LA_GUARDO;
}>;

const LIMITE_DEL_HISTORIAL = 20;

/** Versiones de tarifas sobre PostgreSQL. Solo se agregan; nunca se editan. */
@Injectable()
export class PrismaTarifaRepository implements TarifaRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(tipo: TipoDeCancha): Promise<VersionDeTarifa | undefined> {
    const fila = await this.prisma.tarifaDeCancha.findFirst({
      where: { tipoDeCancha: tipo },
      orderBy: LA_ULTIMA_PRIMERO,
      include: CON_QUIEN_LA_GUARDO,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  async historial(tipo: TipoDeCancha): Promise<VersionDeTarifa[]> {
    const filas = await this.prisma.tarifaDeCancha.findMany({
      where: { tipoDeCancha: tipo },
      orderBy: LA_ULTIMA_PRIMERO,
      include: CON_QUIEN_LA_GUARDO,
      take: LIMITE_DEL_HISTORIAL,
    });
    return filas.map((fila) => this.aVersion(fila));
  }

  async guardarSegun(
    tipo: TipoDeCancha,
    decidir: DecidirTarifa,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDeTarifa | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        // Un candado por tipo de cancha: las tarifas de fútbol 5 y 7 se guardan en paralelo.
        candado: `tarifa:${tipo}`,
        ultima: (tx) =>
          tx.tarifaDeCancha.findFirst({
            where: { tipoDeCancha: tipo },
            orderBy: LA_ULTIMA_PRIMERO,
            include: CON_QUIEN_LA_GUARDO,
          }),
        agregar: (tx, tarifa: Tarifa) =>
          tx.tarifaDeCancha.create({
            data: {
              tipoDeCancha: tarifa.tipo,
              precioDia: tarifa.precioDia.enSoles(),
              precioNoche: tarifa.precioNoche.enSoles(),
              duracionDelTurnoHoras: tarifa.duracion.horas,
              ofreceTurnoCorto: tarifa.ofreceTurnoCorto,
              guardadaPorId: autor.id,
              guardadaEn: autor.en,
            },
            include: CON_QUIEN_LA_GUARDO,
          }),
      },
      (fila) => decidir(fila && this.aVersion(fila)),
    );
    return { cambio, vigente: vigente && this.aVersion(vigente) };
  }

  private aVersion(fila: FilaDeTarifa): VersionDeTarifa {
    return {
      id: fila.id,
      tarifa: new Tarifa({
        tipo: fila.tipoDeCancha,
        precioDia: Monto.desdeCentimos(fila.precioDia.mul(100).toNumber()),
        precioNoche: Monto.desdeCentimos(fila.precioNoche.mul(100).toNumber()),
        duracion: DuracionDelTurno.restaurar(fila.duracionDelTurnoHoras),
        ofreceTurnoCorto: fila.ofreceTurnoCorto,
      }),
      guardadaEn: fila.guardadaEn,
      guardadaPor: nombreDelAutor(this.cifrador, fila.guardadaPor),
    };
  }
}
