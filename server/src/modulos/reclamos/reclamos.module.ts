import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import { PrismaService } from '../../compartido/infraestructura/prisma/prisma.service';
import { AvisarUseCase } from '../avisos/aplicacion/avisar.use-case';
import { AvisosModule } from '../avisos/avisos.module';
import { CorreoModule } from '../correo/correo.module';
import { EnviarCorreoUseCase } from '../correo/aplicacion/enviar-correo.use-case';
import {
  DATOS_DEL_PROVEEDOR,
  type DatosDelProveedor,
} from './aplicacion/datos-del-proveedor.port';
import {
  GENERADOR_DE_CODIGO,
  type GeneradorDeCodigo,
} from './aplicacion/generador-de-codigo.port';
import {
  AbrirHojaUseCase,
  ClasificarHojaUseCase,
  TramitarComoReclamoUseCase,
} from './aplicacion/atender-hoja.use-case';
import { ConsultarHojasUseCase } from './aplicacion/consultar-hojas.use-case';
import { MisHojasUseCase } from './aplicacion/mis-hojas.use-case';
import { ResponderHojaUseCase } from './aplicacion/responder-hoja.use-case';
import { VerHojaUseCase } from './aplicacion/ver-hoja.use-case';
import { RegistrarHojaUseCase } from './aplicacion/registrar-hoja.use-case';
import {
  VERIFICADOR_DE_PERSONAS,
  type VerificadorDePersonas,
} from './aplicacion/verificador-de-personas.port';
import { AltchaVerificadorDePersonas } from './infraestructura/desafio/altcha-verificador-de-personas.adapter';
import { leerCostoDelDesafio } from './infraestructura/desafio/costo-del-desafio';
import { SeguirHojaUseCase } from './aplicacion/seguir-hoja.use-case';
import {
  HOJA_REPOSITORY,
  type HojaRepository,
} from './dominio/hoja.repository';
import { CryptoGeneradorDeCodigoAdapter } from './infraestructura/codigo/crypto-generador-de-codigo.adapter';
import { LibroDeReclamacionesController } from './infraestructura/http/libro-de-reclamaciones.controller';
import { MisHojasController } from './infraestructura/http/mis-hojas.controller';
import {
  AtencionDeReclamosController,
  ReclamosController,
} from './infraestructura/http/reclamos.controller';
import { PrismaHojaRepository } from './infraestructura/persistencia/prisma-hoja.repository';
import { DatosDelLocalProveedorAdapter } from './infraestructura/proveedor/datos-del-local-proveedor.adapter';
import { DatosDelLocalModule } from '../datos-del-local/api-datos-del-local';

/** Libro de Reclamaciones virtual: registro público de hojas y su atención por administración. */
@Module({
  imports: [CorreoModule, AvisosModule, DatosDelLocalModule],
  controllers: [
    LibroDeReclamacionesController,
    MisHojasController,
    ReclamosController,
    AtencionDeReclamosController,
  ],
  providers: [
    { provide: HOJA_REPOSITORY, useClass: PrismaHojaRepository },
    { provide: GENERADOR_DE_CODIGO, useClass: CryptoGeneradorDeCodigoAdapter },
    { provide: DATOS_DEL_PROVEEDOR, useClass: DatosDelLocalProveedorAdapter },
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
    ...[
      SeguirHojaUseCase,
      MisHojasUseCase,
      ConsultarHojasUseCase,
      AbrirHojaUseCase,
      ClasificarHojaUseCase,
      TramitarComoReclamoUseCase,
    ].map((CasoDeUso) => ({
      provide: CasoDeUso,
      useFactory: (hojas: HojaRepository, reloj: Reloj) =>
        new CasoDeUso(hojas, reloj),
      inject: [HOJA_REPOSITORY, RELOJ],
    })),
    {
      provide: VerHojaUseCase,
      useFactory: (
        hojas: HojaRepository,
        reloj: Reloj,
        proveedor: DatosDelProveedor,
      ) => new VerHojaUseCase(hojas, reloj, proveedor),
      inject: [HOJA_REPOSITORY, RELOJ, DATOS_DEL_PROVEEDOR],
    },
    {
      provide: ResponderHojaUseCase,
      useFactory: (
        ...[hojas, correos, avisos, reloj]: [
          HojaRepository,
          EnviarCorreoUseCase,
          AvisarUseCase,
          Reloj,
        ]
      ) => new ResponderHojaUseCase({ hojas, correos, avisos, reloj }),
      inject: [HOJA_REPOSITORY, EnviarCorreoUseCase, AvisarUseCase, RELOJ],
    },
    {
      provide: RegistrarHojaUseCase,
      useFactory: (
        ...[hojas, verificador, generador, proveedor, correos, avisos, reloj]: [
          HojaRepository,
          VerificadorDePersonas,
          GeneradorDeCodigo,
          DatosDelProveedor,
          EnviarCorreoUseCase,
          AvisarUseCase,
          Reloj,
        ]
      ) =>
        new RegistrarHojaUseCase({
          hojas,
          verificador,
          generador,
          proveedor,
          correos,
          avisos,
          reloj,
        }),
      inject: [
        HOJA_REPOSITORY,
        VERIFICADOR_DE_PERSONAS,
        GENERADOR_DE_CODIGO,
        DATOS_DEL_PROVEEDOR,
        EnviarCorreoUseCase,
        AvisarUseCase,
        RELOJ,
      ],
    },
  ],
})
export class ReclamosModule {}
