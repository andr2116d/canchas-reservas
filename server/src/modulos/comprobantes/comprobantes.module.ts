import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { DatosDelLocalModule } from '../datos-del-local/api-datos-del-local';
import { SesionesModule } from '../sesiones/api-sesiones';
import {
  COMPROBANTES,
  type Comprobantes,
} from './aplicacion/comprobantes.port';
import {
  COMPROBANTES_DEL_TITULAR,
  type ComprobantesDelTitular,
} from './aplicacion/comprobantes-del-titular.port';
import {
  CONSULTA_DE_RUC,
  type ConsultaDeRuc,
} from './aplicacion/consulta-de-ruc.port';
import { ConsultarRucUseCase } from './aplicacion/consultar-ruc.use-case';
import { EmitirComprobantesUseCase } from './aplicacion/emitir-comprobantes.use-case';
import { ReintentarComprobanteUseCase } from './aplicacion/reintentar-comprobante.use-case';
import {
  EMISOR,
  type EmisorDeComprobantes,
  SUNAT,
  type Sunat,
} from './aplicacion/sunat.port';
import { VerComprobantesUseCase } from './aplicacion/ver-comprobantes.use-case';
import { DatosDelLocalEmisorAdapter } from './infraestructura/emisor/datos-del-local-emisor.adapter';
import { ComprobantesController } from './infraestructura/http/comprobantes.controller';
import { ComprobantesDeRecepcionController } from './infraestructura/http/comprobantes-de-recepcion.controller';
import { ConsultasDeRucController } from './infraestructura/http/consultas-de-ruc.controller';
import { representacionImpresa } from './infraestructura/pdf/representacion-impresa';
import { PrismaComprobantesAdapter } from './infraestructura/persistencia/prisma-comprobantes.adapter';
import { PrismaComprobantesDelTitularAdapter } from './infraestructura/persistencia/prisma-comprobantes-del-titular.adapter';
import { crearConsultaDeRuc } from './infraestructura/ruc/crear-consulta-de-ruc';
import { leerConfiguracionDeSunat } from './infraestructura/sunat/configuracion-de-sunat';
import { SunatAdapter } from './infraestructura/sunat/sunat.adapter';
import { EmisionDeComprobantesTarea } from './infraestructura/tareas/emision-de-comprobantes.tarea';

/** Una vuelta que no emite nada: sin certificado configurado, fuera de producción no hay comprobantes. */
const SIN_COMPROBANTES = {
  ejecutar: () => Promise.resolve(0),
  emitirDePago: () => Promise.resolve(false),
  emitirDeDevolucion: () => Promise.resolve(false),
} as unknown as EmitirComprobantesUseCase;

/** Boletas, facturas y notas de crédito electrónicas de los cobros en línea y en recepción. */
@Module({
  imports: [SesionesModule, DatosDelLocalModule],
  controllers: [
    ComprobantesController,
    ComprobantesDeRecepcionController,
    ConsultasDeRucController,
  ],
  providers: [
    {
      provide: CONSULTA_DE_RUC,
      useFactory: () => crearConsultaDeRuc(process.env),
    },
    {
      provide: ConsultarRucUseCase,
      useFactory: (consulta: ConsultaDeRuc) =>
        new ConsultarRucUseCase(consulta),
      inject: [CONSULTA_DE_RUC],
    },
    { provide: COMPROBANTES, useClass: PrismaComprobantesAdapter },
    {
      provide: COMPROBANTES_DEL_TITULAR,
      useClass: PrismaComprobantesDelTitularAdapter,
    },
    { provide: EMISOR, useClass: DatosDelLocalEmisorAdapter },
    {
      provide: SUNAT,
      useFactory: () => {
        const configuracion = leerConfiguracionDeSunat(process.env);
        return configuracion ? new SunatAdapter(configuracion) : null;
      },
    },
    {
      provide: EmitirComprobantesUseCase,
      useFactory: (
        comprobantes: Comprobantes,
        sunat: Sunat | null,
        emisor: EmisorDeComprobantes,
        reloj: Reloj,
      ) =>
        sunat
          ? new EmitirComprobantesUseCase({
              comprobantes,
              sunat,
              emisor,
              reloj,
            })
          : SIN_COMPROBANTES,
      inject: [COMPROBANTES, SUNAT, EMISOR, RELOJ],
    },
    {
      provide: VerComprobantesUseCase,
      useFactory: (
        comprobantes: ComprobantesDelTitular,
        emisor: EmisorDeComprobantes,
        sunat: Sunat | null,
      ) =>
        new VerComprobantesUseCase(
          comprobantes,
          emisor,
          sunat?.entorno ?? 'PRUEBAS',
          representacionImpresa,
        ),
      inject: [COMPROBANTES_DEL_TITULAR, EMISOR, SUNAT],
    },
    EmisionDeComprobantesTarea,
    {
      provide: ReintentarComprobanteUseCase,
      useFactory: (
        comprobantes: Comprobantes,
        sunat: Sunat | null,
        emisor: EmisorDeComprobantes,
        reloj: Reloj,
      ) =>
        new ReintentarComprobanteUseCase({
          comprobantes,
          sunat,
          emisor,
          reloj,
        }),
      inject: [COMPROBANTES, SUNAT, EMISOR, RELOJ],
    },
  ],
  exports: [EmitirComprobantesUseCase, ReintentarComprobanteUseCase],
})
export class ComprobantesModule {}
