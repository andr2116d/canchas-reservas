import type { Provider } from '@nestjs/common';
import { CANCHAS_PARA_REUBICAR } from './aplicacion/canchas-para-reubicar.port';
import {
  REGISTRO_DE_REUBICACIONES,
  ReubicarReservaUseCase,
} from './aplicacion/reubicar-reserva.use-case';
import { MapaCanchasParaReubicarAdapter } from './infraestructura/mapa/mapa-canchas-para-reubicar.adapter';
import { PrismaRegistroDeReubicacionesAdapter } from './infraestructura/persistencia/prisma-registro-de-reubicaciones.adapter';

/** Reubicar una reserva: dónde se guarda el cambio, de dónde salen las canchas libres y el caso de uso. */
export const PROVEEDORES_DE_REUBICACION: Provider[] = [
  {
    provide: REGISTRO_DE_REUBICACIONES,
    useClass: PrismaRegistroDeReubicacionesAdapter,
  },
  { provide: CANCHAS_PARA_REUBICAR, useClass: MapaCanchasParaReubicarAdapter },
  ReubicarReservaUseCase,
];
