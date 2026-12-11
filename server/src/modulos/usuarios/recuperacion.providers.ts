import type { Provider } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import {
  CORREO_DE_RECUPERACION_ADMIN,
  leerCorreoDeRecuperacionAdmin,
} from '../../compartido/infraestructura/configuracion/correo-de-recuperacion-admin';
import {
  leerUrlPublica,
  URL_PUBLICA,
} from '../../compartido/infraestructura/configuracion/url-publica';
import { AvisarUseCase } from '../avisos/aplicacion/avisar.use-case';
import { EnviarCorreoUseCase } from '../correo/aplicacion/enviar-correo.use-case';
import { CambiarConEnlaceUseCase } from './aplicacion/cambiar-con-enlace.use-case';
import {
  GENERADOR_DE_CODIGO_DE_RECUPERACION,
  type GeneradorDeCodigoDeRecuperacion,
} from './aplicacion/generador-de-codigo-de-recuperacion.port';
import {
  HASHEADOR_CONTRASENA,
  type HasheadorContrasena,
} from './aplicacion/hasheador-contrasena.port';
import { PedirRecuperacionUseCase } from './aplicacion/pedir-recuperacion.use-case';
import {
  PIEZAS_DE_RECUPERACION,
  type PiezasDeRecuperacion,
} from './aplicacion/piezas-de-recuperacion';
import { RestablecerAdministradorUseCase } from './aplicacion/restablecer-administrador.use-case';
import {
  ACCESO_REPOSITORY,
  type AccesoRepository,
} from './dominio/acceso.repository';
import {
  RECUPERACION_REPOSITORY,
  type RecuperacionRepository,
} from './dominio/recuperacion.repository';
import { LimiteDeRecuperaciones } from './infraestructura/http/limite-de-recuperaciones';
import { PrismaRecuperacionRepository } from './infraestructura/persistencia/prisma-recuperacion.repository';
import { CryptoGeneradorDeCodigoDeRecuperacionAdapter } from './infraestructura/seguridad/crypto-generador-de-codigo-de-recuperacion.adapter';

const ENTORNO_DE_RECUPERACION = Symbol('ENTORNO_DE_RECUPERACION');

interface EntornoDeRecuperacion {
  reloj: Reloj;
  correoDeRecuperacionAdmin: string | null;
}

/** Casos de uso y piezas de la recuperación de contraseña (jugadores y personal). */
export const PROVIDERS_DE_RECUPERACION: Provider[] = [
  LimiteDeRecuperaciones,
  { provide: URL_PUBLICA, useFactory: () => leerUrlPublica(process.env) },
  {
    provide: CORREO_DE_RECUPERACION_ADMIN,
    useFactory: (configuracion: Configuracion) =>
      leerCorreoDeRecuperacionAdmin(
        process.env,
        configuracion.dominioCorporativo,
      ),
    inject: [CONFIGURACION],
  },
  {
    provide: ENTORNO_DE_RECUPERACION,
    useFactory: (
      reloj: Reloj,
      correoDeRecuperacionAdmin: string | null,
    ): EntornoDeRecuperacion => ({ reloj, correoDeRecuperacionAdmin }),
    inject: [RELOJ, CORREO_DE_RECUPERACION_ADMIN],
  },
  {
    provide: RECUPERACION_REPOSITORY,
    useClass: PrismaRecuperacionRepository,
  },
  {
    provide: GENERADOR_DE_CODIGO_DE_RECUPERACION,
    useClass: CryptoGeneradorDeCodigoDeRecuperacionAdapter,
  },
  {
    provide: PIEZAS_DE_RECUPERACION,
    useFactory: (
      recuperacion: RecuperacionRepository,
      generador: GeneradorDeCodigoDeRecuperacion,
      correos: EnviarCorreoUseCase,
      entorno: EntornoDeRecuperacion,
    ): PiezasDeRecuperacion => ({
      recuperacion,
      generador,
      correos,
      ...entorno,
    }),
    inject: [
      RECUPERACION_REPOSITORY,
      GENERADOR_DE_CODIGO_DE_RECUPERACION,
      EnviarCorreoUseCase,
      ENTORNO_DE_RECUPERACION,
    ],
  },
  {
    provide: PedirRecuperacionUseCase,
    useFactory: (
      accesos: AccesoRepository,
      piezas: PiezasDeRecuperacion,
      avisos: AvisarUseCase,
      urlPublica: string,
    ) => new PedirRecuperacionUseCase(accesos, piezas, avisos, urlPublica),
    inject: [
      ACCESO_REPOSITORY,
      PIEZAS_DE_RECUPERACION,
      AvisarUseCase,
      URL_PUBLICA,
    ],
  },
  {
    provide: CambiarConEnlaceUseCase,
    useFactory: (
      piezas: PiezasDeRecuperacion,
      hasheador: HasheadorContrasena,
    ) => new CambiarConEnlaceUseCase(piezas, hasheador),
    inject: [PIEZAS_DE_RECUPERACION, HASHEADOR_CONTRASENA],
  },
  {
    provide: RestablecerAdministradorUseCase,
    useFactory: (
      accesos: AccesoRepository,
      recuperacion: RecuperacionRepository,
      hasheador: HasheadorContrasena,
      reloj: Reloj,
    ) =>
      new RestablecerAdministradorUseCase(
        accesos,
        recuperacion,
        hasheador,
        reloj,
      ),
    inject: [
      ACCESO_REPOSITORY,
      RECUPERACION_REPOSITORY,
      HASHEADOR_CONTRASENA,
      RELOJ,
    ],
  },
];
