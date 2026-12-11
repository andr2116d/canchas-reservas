import { Module } from '@nestjs/common';
import {
  ALMACEN_DE_EVIDENCIAS,
  type AlmacenDeEvidencias,
} from '../../compartido/aplicacion/almacen-de-evidencias.port';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { SubirEvidenciaUseCase } from './aplicacion/subir-evidencia.use-case';
import { VerEvidenciaUseCase } from './aplicacion/ver-evidencia.use-case';
import {
  EVIDENCIAS_DE_PAGO_REPOSITORY,
  type EvidenciasDePagoRepository,
} from './dominio/evidencia-de-pago.repository';
import { EvidenciasDePagoController } from './infraestructura/http/evidencias-de-pago.controller';
import { PrismaEvidenciaDePagoRepository } from './infraestructura/persistencia/prisma-evidencia-de-pago.repository';

@Module({
  controllers: [EvidenciasDePagoController],
  providers: [
    {
      provide: EVIDENCIAS_DE_PAGO_REPOSITORY,
      useClass: PrismaEvidenciaDePagoRepository,
    },
    {
      provide: SubirEvidenciaUseCase,
      useFactory: (
        repo: EvidenciasDePagoRepository,
        almacen: AlmacenDeEvidencias,
        reloj: Reloj,
      ) => new SubirEvidenciaUseCase(repo, almacen, reloj),
      inject: [EVIDENCIAS_DE_PAGO_REPOSITORY, ALMACEN_DE_EVIDENCIAS, RELOJ],
    },
    {
      provide: VerEvidenciaUseCase,
      useFactory: (
        repo: EvidenciasDePagoRepository,
        almacen: AlmacenDeEvidencias,
      ) => new VerEvidenciaUseCase(repo, almacen),
      inject: [EVIDENCIAS_DE_PAGO_REPOSITORY, ALMACEN_DE_EVIDENCIAS],
    },
  ],
})
export class EvidenciasDePagoModule {}
