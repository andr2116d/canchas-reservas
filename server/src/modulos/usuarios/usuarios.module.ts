import { Module, type Provider } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import {
  HASHEADOR_CONTRASENA,
  type HasheadorContrasena,
} from './aplicacion/hasheador-contrasena.port';
import { ConsultarCuentaUseCase } from './aplicacion/consultar-cuenta.use-case';
import { CambiarContrasenaTemporalUseCase } from './aplicacion/cambiar-contrasena-temporal.use-case';
import { CambiarMiContrasenaUseCase } from './aplicacion/cambiar-mi-contrasena.use-case';
import { ActualizarMiCuentaUseCase } from './aplicacion/actualizar-mi-cuenta.use-case';
import { IniciarSesionUseCase } from './aplicacion/iniciar-sesion.use-case';
import { RegistrarPersonalUseCase } from './aplicacion/registrar-personal.use-case';
import { RegistrarJugadorUseCase } from './aplicacion/registrar-jugador.use-case';
import {
  USUARIO_REPOSITORY,
  type UsuarioRepository,
} from './dominio/usuario.repository';
import { AbrirSesionUseCase, SesionesModule } from '../sesiones/api-sesiones';
import {
  ACCESO_REPOSITORY,
  type AccesoRepository,
} from './dominio/acceso.repository';
import { ReglasDeCorreo } from './dominio/reglas-de-correo';
import {
  CONTEXTO_DE_CUENTAS,
  type ContextoDeCuentas,
} from './aplicacion/contexto-de-cuentas';
import { PROVIDERS_DE_RECEPCIONISTAS } from './recepcionistas.providers';
import { CuentaController } from './infraestructura/http/cuenta.controller';
import { DatosPropiosController } from './infraestructura/http/datos-propios.controller';
import { ActividadDeLaCuentaController } from './infraestructura/http/actividad-de-la-cuenta.controller';
import { ConsultarMisAccesosUseCase } from './aplicacion/consultar-mis-accesos.use-case';
import { CambiarMiTipoDeDocumentoUseCase } from './aplicacion/cambiar-mi-tipo-de-documento.use-case';
import { CompletarMisDatosUseCase } from './aplicacion/completar-mis-datos.use-case';
import { InicioDeSesionController } from './infraestructura/http/inicio-de-sesion.controller';
import { RecepcionistasController } from './infraestructura/http/recepcionistas.controller';
import { CuentaDeRecepcionistaController } from './infraestructura/http/cuenta-de-recepcionista.controller';
import { JugadoresController } from './infraestructura/http/jugadores.controller';
import { LimiteDeInicios } from './infraestructura/http/limite-de-inicios';
import { PrismaAccesoRepository } from './infraestructura/persistencia/prisma-acceso.repository';
import { PrismaUsuarioRepository } from './infraestructura/persistencia/prisma-usuario.repository';
import { Argon2HasheadorContrasenaAdapter } from './infraestructura/seguridad/argon2-hasheador-contrasena.adapter';
import {
  CLIENTES_DE_RECEPCION,
  ClientesDeRecepcionUseCase,
} from './aplicacion/clientes-de-recepcion.use-case';
import { ClientesDeRecepcionController } from './infraestructura/http/clientes-de-recepcion.controller';
import { PrismaClientesDeRecepcionAdapter } from './infraestructura/persistencia/prisma-clientes-de-recepcion.adapter';
import { AvisarUseCase } from '../avisos/aplicacion/avisar.use-case';
import { AvisosModule } from '../avisos/avisos.module';
import { EnviarCorreoUseCase } from '../correo/aplicacion/enviar-correo.use-case';
import { CorreoModule } from '../correo/correo.module';
import { CambiarConEnlaceUseCase } from './aplicacion/cambiar-con-enlace.use-case';
import {
  GENERADOR_DE_CODIGO_DE_RECUPERACION,
  type GeneradorDeCodigoDeRecuperacion,
} from './aplicacion/generador-de-codigo-de-recuperacion.port';
import { PedirRecuperacionUseCase } from './aplicacion/pedir-recuperacion.use-case';
import {
  PIEZAS_DE_RECUPERACION,
  type PiezasDeRecuperacion,
} from './aplicacion/piezas-de-recuperacion';
import {
  RECUPERACION_REPOSITORY,
  type RecuperacionRepository,
} from './dominio/recuperacion.repository';
import {
  leerUrlPublica,
  URL_PUBLICA,
} from '../../compartido/infraestructura/configuracion/url-publica';
import { LimiteDeRecuperaciones } from './infraestructura/http/limite-de-recuperaciones';
import { RecuperacionController } from './infraestructura/http/recuperacion.controller';
import { PrismaRecuperacionRepository } from './infraestructura/persistencia/prisma-recuperacion.repository';
import { CryptoGeneradorDeCodigoDeRecuperacionAdapter } from './infraestructura/seguridad/crypto-generador-de-codigo-de-recuperacion.adapter';

import { DesafiosModule } from '../desafios/api-desafios';
import { PROVIDERS_DE_IDENTIDAD } from './identidad.providers';
import { ConsultasDeDniController } from './infraestructura/http/consultas-de-dni.controller';
import { IdentidadDeClientesController } from './infraestructura/http/identidad-de-clientes.controller';

/** Cuentas de usuario: registro de jugadores y consulta de la propia cuenta. */
@Module({
  imports: [SesionesModule, CorreoModule, AvisosModule, DesafiosModule],
  controllers: [
    RecuperacionController,
    JugadoresController,
    CuentaController,
    DatosPropiosController,
    ActividadDeLaCuentaController,
    InicioDeSesionController,
    RecepcionistasController,
    CuentaDeRecepcionistaController,
    ClientesDeRecepcionController,
    ConsultasDeDniController,
    IdentidadDeClientesController,
  ],
  exports: [RegistrarPersonalUseCase, ClientesDeRecepcionUseCase],
  providers: [
    ...PROVIDERS_DE_RECEPCIONISTAS,
    ...PROVIDERS_DE_IDENTIDAD,
    LimiteDeInicios,
    LimiteDeRecuperaciones,
    { provide: URL_PUBLICA, useFactory: () => leerUrlPublica(process.env) },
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
        reloj: Reloj,
      ): PiezasDeRecuperacion => ({ recuperacion, generador, correos, reloj }),
      inject: [
        RECUPERACION_REPOSITORY,
        GENERADOR_DE_CODIGO_DE_RECUPERACION,
        EnviarCorreoUseCase,
        RELOJ,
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
    ClientesDeRecepcionUseCase,
    {
      provide: CLIENTES_DE_RECEPCION,
      useClass: PrismaClientesDeRecepcionAdapter,
    },
    Argon2HasheadorContrasenaAdapter,
    { provide: ACCESO_REPOSITORY, useClass: PrismaAccesoRepository },
    { provide: USUARIO_REPOSITORY, useClass: PrismaUsuarioRepository },
    {
      provide: HASHEADOR_CONTRASENA,
      useExisting: Argon2HasheadorContrasenaAdapter,
    },
    {
      provide: ReglasDeCorreo,
      useFactory: (configuracion: Configuracion) =>
        new ReglasDeCorreo(configuracion.dominioCorporativo),
      inject: [CONFIGURACION],
    },
    {
      provide: RegistrarJugadorUseCase,
      useFactory: (
        usuarios: UsuarioRepository,
        hasheador: HasheadorContrasena,
        abrirSesion: AbrirSesionUseCase,
        contexto: ContextoDeCuentas,
      ) =>
        new RegistrarJugadorUseCase(usuarios, hasheador, abrirSesion, contexto),
      inject: [
        USUARIO_REPOSITORY,
        HASHEADOR_CONTRASENA,
        AbrirSesionUseCase,
        CONTEXTO_DE_CUENTAS,
      ],
    },
    {
      provide: CONTEXTO_DE_CUENTAS,
      useFactory: (reloj: Reloj, correos: ReglasDeCorreo) => ({
        reloj,
        correos,
      }),
      inject: [RELOJ, ReglasDeCorreo],
    },
    {
      provide: ConsultarCuentaUseCase,
      useFactory: (usuarios: UsuarioRepository) =>
        new ConsultarCuentaUseCase(usuarios),
      inject: [USUARIO_REPOSITORY],
    },
    {
      provide: IniciarSesionUseCase,
      useFactory: (
        accesos: AccesoRepository,
        hasheador: Argon2HasheadorContrasenaAdapter,
        abrirSesion: AbrirSesionUseCase,
        contexto: ContextoDeCuentas,
      ) =>
        new IniciarSesionUseCase(
          accesos,
          (texto, hash) => hasheador.verificar(texto, hash),
          abrirSesion,
          contexto,
        ),
      inject: [
        ACCESO_REPOSITORY,
        Argon2HasheadorContrasenaAdapter,
        AbrirSesionUseCase,
        CONTEXTO_DE_CUENTAS,
      ],
    },
    ...[CambiarContrasenaTemporalUseCase, CambiarMiContrasenaUseCase].map(
      (CasoDeUso): Provider => ({
        provide: CasoDeUso,
        useFactory: (
          accesos: AccesoRepository,
          hasheador: Argon2HasheadorContrasenaAdapter,
          abrirSesion: AbrirSesionUseCase,
        ) =>
          new CasoDeUso(
            accesos,
            hasheador,
            (texto, hash) => hasheador.verificar(texto, hash),
            abrirSesion,
          ),
        inject: [
          ACCESO_REPOSITORY,
          Argon2HasheadorContrasenaAdapter,
          AbrirSesionUseCase,
        ],
      }),
    ),
    {
      provide: ActualizarMiCuentaUseCase,
      useFactory: (usuarios: UsuarioRepository, contexto: ContextoDeCuentas) =>
        new ActualizarMiCuentaUseCase(usuarios, contexto),
      inject: [USUARIO_REPOSITORY, CONTEXTO_DE_CUENTAS],
    },
    {
      provide: ConsultarMisAccesosUseCase,
      useFactory: (accesos: AccesoRepository) =>
        new ConsultarMisAccesosUseCase(accesos),
      inject: [ACCESO_REPOSITORY],
    },
    ...[CompletarMisDatosUseCase, CambiarMiTipoDeDocumentoUseCase].map(
      (CasoDeUso) => ({
        provide: CasoDeUso,
        useFactory: (usuarios: UsuarioRepository, reloj: Reloj) =>
          new CasoDeUso(usuarios, reloj),
        inject: [USUARIO_REPOSITORY, RELOJ],
      }),
    ),
    {
      provide: RegistrarPersonalUseCase,
      useFactory: (
        usuarios: UsuarioRepository,
        hasheador: HasheadorContrasena,
        correos: ReglasDeCorreo,
        reloj: Reloj,
      ) => new RegistrarPersonalUseCase(usuarios, hasheador, correos, reloj),
      inject: [USUARIO_REPOSITORY, HASHEADOR_CONTRASENA, ReglasDeCorreo, RELOJ],
    },
  ],
})
export class UsuariosModule {}
