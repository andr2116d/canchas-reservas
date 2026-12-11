import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { ConsultarTopeDeTurnosUseCase } from './aplicacion/consultar-tope-de-turnos.use-case';
import { DefinirTopeDeTurnosUseCase } from './aplicacion/definir-tope-de-turnos.use-case';
import { TopeVigenteUseCase } from './aplicacion/tope-vigente.use-case';
import {
  TOPE_DE_TURNOS_REPOSITORY,
  type TopeDeTurnosRepository,
} from './dominio/tope-de-turnos.repository';
import { TopeDeTurnosController } from './infraestructura/http/tope-de-turnos.controller';
import { PrismaTopeDeTurnosRepository } from './infraestructura/persistencia/prisma-tope-de-turnos.repository';

/** Tope de turnos seguidos por reserva y el que rige para las reservas nuevas de la web. */
@Module({
  controllers: [TopeDeTurnosController],
  providers: [
    {
      provide: TOPE_DE_TURNOS_REPOSITORY,
      useClass: PrismaTopeDeTurnosRepository,
    },
    {
      provide: DefinirTopeDeTurnosUseCase,
      useFactory: (topes: TopeDeTurnosRepository, reloj: Reloj) =>
        new DefinirTopeDeTurnosUseCase(topes, reloj),
      inject: [TOPE_DE_TURNOS_REPOSITORY, RELOJ],
    },
    {
      provide: ConsultarTopeDeTurnosUseCase,
      useFactory: (topes: TopeDeTurnosRepository) =>
        new ConsultarTopeDeTurnosUseCase(topes),
      inject: [TOPE_DE_TURNOS_REPOSITORY],
    },
    {
      provide: TopeVigenteUseCase,
      useFactory: (topes: TopeDeTurnosRepository) =>
        new TopeVigenteUseCase(topes),
      inject: [TOPE_DE_TURNOS_REPOSITORY],
    },
  ],
  exports: [TopeVigenteUseCase],
})
export class TopeDeTurnosModule {}
