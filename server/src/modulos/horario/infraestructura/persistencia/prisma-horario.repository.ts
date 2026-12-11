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
import { DIAS_DE_LA_SEMANA } from '../../dominio/dia-de-la-semana';
import type {
  DecidirHorario,
  HorarioRepository,
  VersionDeHorario,
} from '../../dominio/horario.repository';
import { HorarioDelDia } from '../../dominio/horario-del-dia';
import { HorarioSemanal } from '../../dominio/horario-semanal';

const COMPLETO = {
  dias: true,
  guardadoPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.HorarioDeAtencionInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.HorarioDeAtencionOrderByWithRelationInput;

type FilaDeHorario = Prisma.HorarioDeAtencionGetPayload<{
  include: typeof COMPLETO;
}>;

const LIMITE_DEL_HISTORIAL = 20;

/** Versiones del horario de atención sobre PostgreSQL. Solo se agregan; nunca se editan. */
@Injectable()
export class PrismaHorarioRepository implements HorarioRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async vigente(): Promise<VersionDeHorario | undefined> {
    const fila = await this.prisma.horarioDeAtencion.findFirst({
      orderBy: LA_ULTIMA_PRIMERO,
      include: COMPLETO,
    });
    return fila ? this.aVersion(fila) : undefined;
  }

  async historial(): Promise<VersionDeHorario[]> {
    const filas = await this.prisma.horarioDeAtencion.findMany({
      orderBy: LA_ULTIMA_PRIMERO,
      include: COMPLETO,
      take: LIMITE_DEL_HISTORIAL,
    });
    return filas.map((fila) => this.aVersion(fila));
  }

  async guardarSegun(
    decidir: DecidirHorario,
    autor: { id: number; en: Date },
    reservasFueraDeHorario: string[],
  ): Promise<{ cambio: boolean; vigente: VersionDeHorario | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'horario_de_atencion',
        ultima: (tx) =>
          tx.horarioDeAtencion.findFirst({
            orderBy: LA_ULTIMA_PRIMERO,
            include: COMPLETO,
          }),
        agregar: (tx, horario: HorarioSemanal) =>
          tx.horarioDeAtencion.create({
            data: {
              minutoDeInicioDeLaNoche: horario.inicioDeLaNoche.minutos,
              guardadoPorId: autor.id,
              guardadoEn: autor.en,
              reservasFueraDeHorario,
              dias: { create: this.filasDeLosDias(horario) },
            },
            include: COMPLETO,
          }),
      },
      (fila) => decidir(fila && this.aVersion(fila)),
    );
    return { cambio, vigente: vigente && this.aVersion(vigente) };
  }

  private filasDeLosDias(horario: HorarioSemanal) {
    return DIAS_DE_LA_SEMANA.flatMap((dia) => {
      const delDia = horario.del(dia);
      if (!delDia) return [];
      return [
        {
          dia,
          minutoDeApertura: delDia.abre.minutos,
          minutoDeCierre: delDia.cierra.minutos,
          minutoDeInicioDeLaNoche: delDia.inicioDeLaNoche?.minutos ?? null,
        },
      ];
    });
  }

  private aVersion(fila: FilaDeHorario): VersionDeHorario {
    const dias = new Map(
      fila.dias.map((dia) => [
        dia.dia,
        HorarioDelDia.restaurar(
          dia.minutoDeApertura,
          dia.minutoDeCierre,
          dia.minutoDeInicioDeLaNoche ?? undefined,
        ),
      ]),
    );
    return {
      id: fila.id,
      horario: HorarioSemanal.restaurar(fila.minutoDeInicioDeLaNoche, dias),
      guardadoEn: fila.guardadoEn,
      guardadoPor: nombreDelAutor(this.cifrador, fila.guardadoPor),
    };
  }
}
