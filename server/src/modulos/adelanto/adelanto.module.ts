import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { ConsultarAdelantoUseCase } from './aplicacion/consultar-adelanto.use-case';
import { DefinirAdelantoUseCase } from './aplicacion/definir-adelanto.use-case';
import {
  ADELANTO_REPOSITORY,
  type AdelantoRepository,
} from './dominio/adelanto.repository';
import { AdelantoController } from './infraestructura/http/adelanto.controller';
import { PrismaAdelantoRepository } from './infraestructura/persistencia/prisma-adelanto.repository';
import { VentanaDeLlegadaUseCase } from './aplicacion/ventana-de-llegada.use-case';
import {
  VENTANAS_DE_LLEGADA,
  type VentanasDeLlegada,
} from './dominio/ventanas-de-llegada.repository';
import { VentanaDeLlegadaController } from './infraestructura/http/ventana-de-llegada.controller';
import { PrismaVentanasDeLlegadaAdapter } from './infraestructura/persistencia/prisma-ventanas-de-llegada.adapter';

/** Adelanto mínimo y ventana de llegada del local, con sus historiales. */
@Module({
  controllers: [AdelantoController, VentanaDeLlegadaController],
  providers: [
    { provide: ADELANTO_REPOSITORY, useClass: PrismaAdelantoRepository },
    { provide: VENTANAS_DE_LLEGADA, useClass: PrismaVentanasDeLlegadaAdapter },
    {
      provide: VentanaDeLlegadaUseCase,
      useFactory: (ventanas: VentanasDeLlegada, reloj: Reloj) =>
        new VentanaDeLlegadaUseCase(ventanas, reloj),
      inject: [VENTANAS_DE_LLEGADA, RELOJ],
    },
    {
      provide: DefinirAdelantoUseCase,
      useFactory: (adelantos: AdelantoRepository, reloj: Reloj) =>
        new DefinirAdelantoUseCase(adelantos, reloj),
      inject: [ADELANTO_REPOSITORY, RELOJ],
    },
    {
      provide: ConsultarAdelantoUseCase,
      useFactory: (adelantos: AdelantoRepository) =>
        new ConsultarAdelantoUseCase(adelantos),
      inject: [ADELANTO_REPOSITORY],
    },
  ],
  exports: [ADELANTO_REPOSITORY, VentanaDeLlegadaUseCase],
})
export class AdelantoModule {}
