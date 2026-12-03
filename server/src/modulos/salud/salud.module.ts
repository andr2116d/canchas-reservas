import { Module } from '@nestjs/common';
import { SaludController } from './infraestructura/http/salud.controller';

/** El chequeo de salud que usa el balanceador de carga. */
@Module({ controllers: [SaludController] })
export class SaludModule {}
