import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import { PostgresEscucha } from '../../compartido/infraestructura/tiempo-real/postgres-escucha';
import { ConsultarDisponibilidadUseCase, DisponibilidadModule } from '../disponibilidad/api-disponibilidad';
import {
  ALTAVOZ_DEL_LOCAL,
  type AltavozDelLocal,
} from './aplicacion/altavoz-del-local.port';
import {
  ANUNCIOS_DEL_LOCAL,
  type AnunciosDelLocal,
} from './aplicacion/anuncios-del-local.port';
import { AnunciarEnElLocalUseCase } from './aplicacion/anunciar-en-el-local.use-case';
import { crearAltavozDelLocal } from './infraestructura/altavoz/crear-altavoz-del-local';
import { PrismaAnunciosDelLocalAdapter } from './infraestructura/persistencia/prisma-anuncios-del-local.adapter';
import {
  AnunciosDelLocalTarea,
  ESCUCHA_DE_ANUNCIOS,
} from './infraestructura/tareas/anuncios-del-local.tarea';

/** El altavoz del local: dice las reservas nuevas, las llegadas y el inicio y fin de cada turno. */
@Module({
  imports: [DisponibilidadModule],
  providers: [
    { provide: ANUNCIOS_DEL_LOCAL, useClass: PrismaAnunciosDelLocalAdapter },
    {
      provide: ALTAVOZ_DEL_LOCAL,
      useFactory: () => crearAltavozDelLocal(process.env),
    },
    {
      // El mismo canal que avisa cada cambio de una reserva al mapa de turnos.
      provide: ESCUCHA_DE_ANUNCIOS,
      useFactory: (c: Configuracion) =>
        new PostgresEscucha(c.urlBaseDeDatos, 'disponibilidad'),
      inject: [CONFIGURACION],
    },
    {
      provide: AnunciarEnElLocalUseCase,
      useFactory: (
        anuncios: AnunciosDelLocal,
        altavoz: AltavozDelLocal,
        reloj: Reloj,
        mapa: ConsultarDisponibilidadUseCase,
      ) => new AnunciarEnElLocalUseCase(anuncios, altavoz, reloj, mapa),
      inject: [ANUNCIOS_DEL_LOCAL, ALTAVOZ_DEL_LOCAL, RELOJ, ConsultarDisponibilidadUseCase],
    },
    AnunciosDelLocalTarea,
  ],
  exports: [AnunciarEnElLocalUseCase, ALTAVOZ_DEL_LOCAL],
})
export class AnunciosDelLocalModule {}
