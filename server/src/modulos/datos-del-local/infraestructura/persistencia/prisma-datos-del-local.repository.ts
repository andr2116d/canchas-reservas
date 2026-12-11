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
import type { DatosDelLocal } from '../../dominio/datos-del-local';
import type {
  DecidirDatos,
  DatosDelLocalRepository,
  VersionDelLocal,
} from '../../dominio/datos-del-local.repository';
import { cifrarDatos, descifrarDatos } from './datos-del-local.mapper';

/** Los datos por agregar y qué campos cambian respecto de la versión vigente. */
interface DatosPorGuardar {
  datos: DatosDelLocal;
  camposCambiados: ReturnType<DatosDelLocal['camposQueCambian']>;
}

const CON_QUIEN_LO_GUARDO = {
  guardadoPor: { select: COLUMNAS_DEL_AUTOR },
} as const satisfies Prisma.DatosDelLocalInclude;

// Rige la última que se agregó: los guardados van de a uno y el id sigue ese orden, aunque
// dos instancias del server tengan la hora un poco distinta.
const LA_ULTIMA_PRIMERO = {
  id: 'desc',
} as const satisfies Prisma.DatosDelLocalOrderByWithRelationInput;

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
      orderBy: LA_ULTIMA_PRIMERO,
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

  async guardarSegun(
    decidir: DecidirDatos,
    autor: { id: number; en: Date },
  ): Promise<{ cambio: boolean; vigente: VersionDelLocal | undefined }> {
    const { cambio, vigente } = await guardarSegunLaVigente(
      this.prisma,
      {
        candado: 'datos_del_local',
        ultima: (tx) =>
          tx.datosDelLocal.findFirst({
            orderBy: LA_ULTIMA_PRIMERO,
            include: CON_QUIEN_LO_GUARDO,
          }),
        agregar: (tx, { datos, camposCambiados }: DatosPorGuardar) =>
          tx.datosDelLocal.create({
            data: {
              ...cifrarDatos(this.cifrador, datos),
              camposCambiados,
              guardadoPorId: autor.id,
              guardadoEn: autor.en,
            },
            include: CON_QUIEN_LO_GUARDO,
          }),
      },
      (fila) => {
        const actual = fila && this.aVersion(fila);
        const datos = decidir(actual);
        // Se anota qué cambió respecto de la versión vigente, leída en la misma transacción.
        return (
          datos && {
            datos,
            camposCambiados: datos.camposQueCambian(actual?.datos),
          }
        );
      },
    );
    return { cambio, vigente: vigente && this.aVersion(vigente) };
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
