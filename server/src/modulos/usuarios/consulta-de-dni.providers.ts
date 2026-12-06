import type { Provider } from '@nestjs/common';
import {
  VERIFICADOR_DE_PERSONAS,
  type VerificadorDePersonas,
} from '../desafios/api-desafios';
import {
  CONSULTA_DE_DNI,
  type ConsultaDeDni,
} from './aplicacion/consulta-de-dni.port';
import { ConsultarDniUseCase } from './aplicacion/consultar-dni.use-case';
import {
  USUARIO_REPOSITORY,
  type UsuarioRepository,
} from './dominio/usuario.repository';
import { crearConsultaDeDni } from './infraestructura/identidad/crear-consulta-de-dni';

/** La consulta de un DNI en el registro de identidad que indica el entorno. */
export const PROVIDERS_DE_LA_CONSULTA_DE_DNI: Provider[] = [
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
];
