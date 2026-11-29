import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import {
  type EscuchaDeCanal,
  PostgresEscucha,
} from '../../compartido/infraestructura/tiempo-real/postgres-escucha';
import { SesionesModule } from '../sesiones/api-sesiones';
import { AvisarUseCase } from './aplicacion/avisar.use-case';
import { MisAvisosUseCase } from './aplicacion/mis-avisos.use-case';
import { AVISO_REPOSITORY, type AvisoRepository } from './dominio/aviso';
import { AvisosController } from './infraestructura/http/avisos.controller';
import { PrismaAvisoRepository } from './infraestructura/persistencia/prisma-aviso.repository';
import { AvisosGateway } from './infraestructura/tiempo-real/avisos.gateway';
import {
  ESCUCHA_DE_AVISOS,
  ESCUCHA_DE_RESERVAS,
  RetransmisionACadaPersona,
} from './infraestructura/tiempo-real/retransmision-a-cada-persona';

/** Cada canal de la base, su escucha y el evento que dispara en la sala de su destinatario. */
const RETRANSMISIONES = [
  { escucha: ESCUCHA_DE_AVISOS, canal: 'avisos', evento: 'avisos' },
  {
    escucha: ESCUCHA_DE_RESERVAS,
    canal: 'reservas_del_titular',
    evento: 'reservas',
  },
] as const;

/**
 * Avisos de cada persona en su campana y cambios en sus reservas, en tiempo real. Otros módulos
 * avisan con AvisarUseCase.
 */
@Module({
  imports: [SesionesModule],
  controllers: [AvisosController],
  providers: [
    { provide: AVISO_REPOSITORY, useClass: PrismaAvisoRepository },
    ...[AvisarUseCase, MisAvisosUseCase].map((CasoDeUso) => ({
      provide: CasoDeUso,
      useFactory: (avisos: AvisoRepository, reloj: Reloj) =>
        new CasoDeUso(avisos, reloj),
      inject: [AVISO_REPOSITORY, RELOJ],
    })),
    AvisosGateway,
    ...RETRANSMISIONES.flatMap(({ escucha, canal, evento }) => [
      {
        provide: escucha,
        useFactory: (c: Configuracion) =>
          new PostgresEscucha(c.urlBaseDeDatos, canal),
        inject: [CONFIGURACION],
      },
      {
        provide: `RETRANSMISION_DE_${evento.toUpperCase()}`,
        useFactory: (escuchaDelCanal: EscuchaDeCanal, gateway: AvisosGateway) =>
          new RetransmisionACadaPersona(escuchaDelCanal, gateway, evento),
        inject: [escucha, AvisosGateway],
      },
    ]),
  ],
  exports: [AvisarUseCase],
})
export class AvisosModule {}
