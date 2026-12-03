import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { ConsultarDatosDelLocalUseCase } from './aplicacion/consultar-datos-del-local.use-case';
import { DatosPublicosDelLocalUseCase } from './aplicacion/datos-publicos-del-local.use-case';
import { DefinirDatosDelLocalUseCase } from './aplicacion/definir-datos-del-local.use-case';
import {
  DATOS_DEL_LOCAL_REPOSITORY,
  type DatosDelLocalRepository,
} from './dominio/datos-del-local.repository';
import { DatosDelLocalController } from './infraestructura/http/datos-del-local.controller';
import { PrismaDatosDelLocalRepository } from './infraestructura/persistencia/prisma-datos-del-local.repository';

/** Datos del local (razón social, RUC, dirección, teléfonos y correo) y sus versiones. */
@Module({
  controllers: [DatosDelLocalController],
  providers: [
    {
      provide: DATOS_DEL_LOCAL_REPOSITORY,
      useClass: PrismaDatosDelLocalRepository,
    },
    {
      provide: DefinirDatosDelLocalUseCase,
      useFactory: (repositorio: DatosDelLocalRepository, reloj: Reloj) =>
        new DefinirDatosDelLocalUseCase(repositorio, reloj),
      inject: [DATOS_DEL_LOCAL_REPOSITORY, RELOJ],
    },
    {
      provide: ConsultarDatosDelLocalUseCase,
      useFactory: (repositorio: DatosDelLocalRepository) =>
        new ConsultarDatosDelLocalUseCase(repositorio),
      inject: [DATOS_DEL_LOCAL_REPOSITORY],
    },
    {
      provide: DatosPublicosDelLocalUseCase,
      useFactory: (repositorio: DatosDelLocalRepository) =>
        new DatosPublicosDelLocalUseCase(repositorio),
      inject: [DATOS_DEL_LOCAL_REPOSITORY],
    },
  ],
  exports: [DatosPublicosDelLocalUseCase],
})
export class DatosDelLocalModule {}
