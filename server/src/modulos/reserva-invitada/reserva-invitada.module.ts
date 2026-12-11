import { Module } from '@nestjs/common';
import { PrismaAccesosInvitadosAdapter } from './infraestructura/prisma-accesos-invitados.adapter';

@Module({
  providers: [PrismaAccesosInvitadosAdapter],
  exports: [PrismaAccesosInvitadosAdapter],
})
export class ReservaInvitadaModule {}
