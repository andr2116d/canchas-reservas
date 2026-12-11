import { Module } from '@nestjs/common';
import { CIFRADOR, type Cifrador } from '../../compartido/aplicacion/cifrador.port';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { CONFIGURACION, type Configuracion } from '../../compartido/infraestructura/configuracion/configuracion';
import { PrismaService } from '../../compartido/infraestructura/prisma/prisma.service';
import { CorreoModule, RepartoDeCorreos } from '../correo/api-correo';
import { PrismaAccesosInvitadosAdapter } from './infraestructura/prisma-accesos-invitados.adapter';

const CORREO_INVITADO = Symbol('CORREO_INVITADO');
interface CorreoInvitado {
  dominioCorporativo: string;
  reparto: RepartoDeCorreos;
}

@Module({
  imports: [CorreoModule],
  providers: [
    {
      provide: CORREO_INVITADO,
      useFactory: (configuracion: Configuracion, reparto: RepartoDeCorreos): CorreoInvitado => ({
        dominioCorporativo: configuracion.dominioCorporativo,
        reparto,
      }),
      inject: [CONFIGURACION, RepartoDeCorreos],
    },
    {
      provide: PrismaAccesosInvitadosAdapter,
      useFactory: (
        prisma: PrismaService,
        cifrador: Cifrador,
        reloj: Reloj,
        correo: CorreoInvitado,
      ) => new PrismaAccesosInvitadosAdapter({ prisma, cifrador, reloj, ...correo }),
      inject: [PrismaService, CIFRADOR, RELOJ, CORREO_INVITADO],
    },
  ],
  exports: [PrismaAccesosInvitadosAdapter],
})
export class ReservaInvitadaModule {}
