import type { Provider } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  PreverRecorteDeTurnosUseCase,
  RecortarTurnosUseCase,
} from './aplicacion/recortar-turnos.use-case';
import {
  REGISTRO_DE_RECORTES,
  type RegistroDeRecortes,
} from './aplicacion/registro-de-recortes.port';
import { PrismaRegistroDeRecortesAdapter } from './infraestructura/persistencia/prisma-registro-de-recortes.adapter';

export const PROVEEDORES_DE_RECORTE: Provider[] = [
  {
    provide: REGISTRO_DE_RECORTES,
    useClass: PrismaRegistroDeRecortesAdapter,
  },
  {
    provide: PreverRecorteDeTurnosUseCase,
    useFactory: (registro: RegistroDeRecortes, reloj: Reloj) =>
      new PreverRecorteDeTurnosUseCase(registro, reloj),
    inject: [REGISTRO_DE_RECORTES, RELOJ],
  },
  {
    provide: RecortarTurnosUseCase,
    useFactory: (registro: RegistroDeRecortes, reloj: Reloj) =>
      new RecortarTurnosUseCase(registro, reloj),
    inject: [REGISTRO_DE_RECORTES, RELOJ],
  },
];
