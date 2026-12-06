import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import { PrismaService } from '../../compartido/infraestructura/prisma/prisma.service';
import { VERIFICADOR_DE_PERSONAS } from './aplicacion/verificador-de-personas.port';
import { AltchaVerificadorDePersonas } from './infraestructura/altcha/altcha-verificador-de-personas.adapter';
import { leerCostoDelDesafio } from './infraestructura/configuracion-del-desafio';
import { DesafiosController } from './infraestructura/http/desafios.controller';

/** El desafío anti-bots de prueba de trabajo que comparten los pedidos públicos. */
@Module({
  controllers: [DesafiosController],
  providers: [
    {
      provide: VERIFICADOR_DE_PERSONAS,
      useFactory: (prisma: PrismaService, reloj: Reloj, c: Configuracion) =>
        new AltchaVerificadorDePersonas(
          prisma,
          reloj,
          c.claveHash,
          leerCostoDelDesafio(process.env),
        ),
      inject: [PrismaService, RELOJ, CONFIGURACION],
    },
  ],
  exports: [VERIFICADOR_DE_PERSONAS],
})
export class DesafiosModule {}
