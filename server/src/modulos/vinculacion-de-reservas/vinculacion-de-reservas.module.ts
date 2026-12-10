import { randomBytes, randomInt } from 'node:crypto';
import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { CorreoModule } from '../correo/api-correo';
import { MensajesAlJugadorModule } from '../mensajes-al-jugador/api-mensajes-al-jugador';
import { SesionesModule } from '../sesiones/api-sesiones';
import { VincularReservasUseCase } from './aplicacion/vincular-reservas.use-case';
import {
  ENTREGA_DEL_CODIGO,
  VINCULACIONES,
  type EntregaDelCodigo,
  type Vinculaciones,
} from './aplicacion/vinculaciones.port';
import { EntregaDelCodigoAdapter } from './infraestructura/entrega-del-codigo.adapter';
import { PrismaVinculacionesAdapter } from './infraestructura/prisma-vinculaciones.adapter';
import {
  VinculacionesDeRecepcionController,
  VinculacionesDelJugadorController,
} from './infraestructura/vinculaciones.controller';

@Module({
  imports: [SesionesModule, CorreoModule, MensajesAlJugadorModule],
  controllers: [
    VinculacionesDeRecepcionController,
    VinculacionesDelJugadorController,
  ],
  providers: [
    { provide: VINCULACIONES, useClass: PrismaVinculacionesAdapter },
    { provide: ENTREGA_DEL_CODIGO, useClass: EntregaDelCodigoAdapter },
    {
      provide: VincularReservasUseCase,
      useFactory: (
        vinculaciones: Vinculaciones,
        entrega: EntregaDelCodigo,
        reloj: Reloj,
      ) =>
        new VincularReservasUseCase(
          vinculaciones,
          entrega,
          {
            deRecepcion: () => randomBytes(8).toString('hex').toUpperCase(),
            deContacto: () => String(randomInt(1_000_000)).padStart(6, '0'),
          },
          reloj,
        ),
      inject: [VINCULACIONES, ENTREGA_DEL_CODIGO, RELOJ],
    },
  ],
})
export class VinculacionDeReservasModule {}
