import type { Provider } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  VERIFICADOR_DE_PERSONAS,
  type VerificadorDePersonas,
} from '../desafios/api-desafios';
import {
  CONSULTA_DE_DNI,
  type ConsultaDeDni,
} from './aplicacion/consulta-de-dni.port';
import { ConsultarDniUseCase } from './aplicacion/consultar-dni.use-case';
import { ConsultarIdentidadUseCase } from './aplicacion/consultar-identidad.use-case';
import { IDENTIDADES, type Identidades } from './aplicacion/identidades.port';
import { ValidarIdentidadUseCase } from './aplicacion/validar-identidad.use-case';
import {
  USUARIO_REPOSITORY,
  type UsuarioRepository,
} from './dominio/usuario.repository';
import { crearConsultaDeDni } from './infraestructura/identidad/crear-consulta-de-dni';
import { PrismaIdentidadesAdapter } from './infraestructura/persistencia/prisma-identidades.adapter';

/** La identidad de los jugadores: la consulta del DNI al registrarse y su validación en recepción. */
export const PROVIDERS_DE_IDENTIDAD: Provider[] = [
  {
    provide: CONSULTA_DE_DNI,
    useFactory: () => crearConsultaDeDni(process.env),
  },
  {
    provide: ConsultarDniUseCase,
    useFactory: (
      registro: ConsultaDeDni,
      verificador: VerificadorDePersonas,
      usuarios: UsuarioRepository,
    ) => new ConsultarDniUseCase(registro, verificador, usuarios),
    inject: [CONSULTA_DE_DNI, VERIFICADOR_DE_PERSONAS, USUARIO_REPOSITORY],
  },
  { provide: IDENTIDADES, useClass: PrismaIdentidadesAdapter },
  {
    provide: ConsultarIdentidadUseCase,
    useFactory: (identidades: Identidades) =>
      new ConsultarIdentidadUseCase(identidades),
    inject: [IDENTIDADES],
  },
  {
    provide: ValidarIdentidadUseCase,
    useFactory: (identidades: Identidades, reloj: Reloj) =>
      new ValidarIdentidadUseCase(identidades, reloj),
    inject: [IDENTIDADES, RELOJ],
  },
];
